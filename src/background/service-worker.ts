import type { Annotation, ExplainPortMessage, ExplainResponseMessage } from '../shared/types';
import {
  appendAnnotation,
  deleteAnnotation,
  listAnnotationsForUrl,
  updateAnnotationExplanation,
} from './storage';

const SYSTEM_PROMPT = `You are a reading assistant. Explain the quoted passage clearly and concisely for a general audience.
Use plain language. Do not repeat the quote verbatim unless necessary. Do not include chain-of-thought or meta commentary.
If the passage is very short (a word or two), explain what it likely means in context.`;

async function languageModelAvailability(): Promise<chrome.languageModel.Availability> {
  const lm = chrome.languageModel;
  if (lm == null || typeof lm.availability !== 'function') {
    return 'unavailable';
  }
  try {
    return await lm.availability();
  } catch {
    return 'unavailable';
  }
}

function buildUserPrompt(msg: ExplainPortMessage): string {
  const parts = [
    `Page title: ${msg.pageTitle}`,
    `Page URL: ${msg.url}`,
    '',
    'Quoted text:',
    `"${msg.quote}"`,
    '',
  ];
  if (msg.contextSnippet?.trim()) {
    parts.push('Nearby context (may be truncated):', msg.contextSnippet.trim(), '');
  }
  parts.push('Explain the quoted text.');
  return parts.join('\n');
}

async function streamExplanation(
  msg: ExplainPortMessage,
  post: (m: ExplainResponseMessage) => void,
): Promise<void> {
  const availability = await languageModelAvailability();
  if (availability !== 'available') {
    post({
      type: 'error',
      annotationId: msg.annotationId,
      message:
        availability === 'downloadable' || availability === 'downloading'
          ? 'On-device model is not ready yet. Complete any Chrome prompts to download the model, then try again.'
          : 'On-device AI is not available in this browser or device.',
    });
    return;
  }

  let session: chrome.languageModel.LanguageModelSession;
  try {
    const params = await chrome.languageModel.params();
    session = await chrome.languageModel.create({
      systemPrompt: SYSTEM_PROMPT,
      temperature: params.defaultTemperature,
      topK: params.defaultTopK,
    });
  } catch (e) {
    post({
      type: 'error',
      annotationId: msg.annotationId,
      message: e instanceof Error ? e.message : 'Could not start language model.',
    });
    return;
  }

  let full = '';
  try {
    const stream = session.promptStreaming(buildUserPrompt(msg));
    for await (const chunk of stream) {
      full += chunk;
      post({ type: 'chunk', annotationId: msg.annotationId, text: chunk });
    }
  } catch (e) {
    post({
      type: 'error',
      annotationId: msg.annotationId,
      message: e instanceof Error ? e.message : 'Explanation failed.',
    });
    session.destroy();
    return;
  }

  session.destroy();

  const annotation: Annotation = {
    id: msg.annotationId,
    url: msg.url,
    createdAt: new Date().toISOString(),
    quote: msg.quote,
    explanation: full.trim(),
  };

  await appendAnnotation(annotation);

  post({ type: 'done', annotationId: msg.annotationId, annotation });
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'companion-explain') return;

  port.onMessage.addListener((raw: unknown) => {
    const msg = raw as ExplainPortMessage;
    if (!msg || msg.type !== 'explain') return;

    void (async () => {
      await streamExplanation(msg, (m: ExplainResponseMessage) => port.postMessage(m));
    })();
  });
});

chrome.runtime.onMessage.addListener(
  (
    message: {
      type?: string;
      url?: string;
      annotationId?: string;
      explanation?: string;
    },
    _sender,
    sendResponse: (r: unknown) => void,
  ) => {
    if (message?.type === 'GET_ANNOTATIONS' && typeof message.url === 'string') {
      void listAnnotationsForUrl(message.url).then((annotations) => {
        sendResponse({ ok: true, annotations });
      });
      return true;
    }
    if (message?.type === 'GET_AI_STATUS') {
      void languageModelAvailability().then((availability) => {
        sendResponse({ ok: true, availability });
      });
      return true;
    }
    if (
      message?.type === 'DELETE_ANNOTATION' &&
      typeof message.url === 'string' &&
      typeof message.annotationId === 'string'
    ) {
      void deleteAnnotation(message.url, message.annotationId).then((ok) => {
        sendResponse(ok ? { ok: true } : { ok: false, error: 'Annotation not found' });
      });
      return true;
    }
    if (
      message?.type === 'UPDATE_ANNOTATION_EXPLANATION' &&
      typeof message.url === 'string' &&
      typeof message.annotationId === 'string' &&
      typeof message.explanation === 'string'
    ) {
      void updateAnnotationExplanation(message.url, message.annotationId, message.explanation).then((ok) => {
        sendResponse(ok ? { ok: true } : { ok: false, error: 'Annotation not found' });
      });
      return true;
    }
    return false;
  },
);
