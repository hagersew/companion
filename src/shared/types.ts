export interface Annotation {
  id: string;
  url: string;
  createdAt: string;
  quote: string;
  explanation: string;
  /** AI path failed (usually only set in-session until persisted errors are supported). */
  failed?: boolean;
  /** Set when the user edits the explanation text locally. */
  lastEditedAt?: string;
}

export interface ExplainPortMessage {
  type: 'explain';
  annotationId: string;
  quote: string;
  url: string;
  pageTitle: string;
  /** Short surrounding context from the page */
  contextSnippet?: string;
}

export type ExplainResponseMessage =
  | { type: 'chunk'; annotationId: string; text: string }
  | { type: 'done'; annotationId: string; annotation: Annotation }
  | { type: 'error'; annotationId: string; message: string };

export type BackgroundMessage =
  | { type: 'GET_ANNOTATIONS'; url: string }
  | { type: 'GET_AI_STATUS' }
  | { type: 'DELETE_ANNOTATION'; url: string; annotationId: string }
  | { type: 'UPDATE_ANNOTATION_EXPLANATION'; url: string; annotationId: string; explanation: string };

export type BackgroundResponse =
  | { ok: true; annotations: Annotation[] }
  | { ok: true; availability: string }
  | { ok: true }
  | { ok: false; error: string };
