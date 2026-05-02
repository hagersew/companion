import type { Annotation } from '../shared/types';

const STORAGE_KEY = 'companionAnnotationsV1';

export interface AnnotationStoreShape {
  byUrl: Record<string, Annotation[]>;
}

export async function loadStore(): Promise<AnnotationStoreShape> {
  const raw = await chrome.storage.local.get(STORAGE_KEY);
  const data = raw[STORAGE_KEY] as AnnotationStoreShape | undefined;
  return data ?? { byUrl: {} };
}

export async function saveStore(store: AnnotationStoreShape): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: store });
}

export async function listAnnotationsForUrl(url: string): Promise<Annotation[]> {
  const store = await loadStore();
  return store.byUrl[url] ?? [];
}

export async function appendAnnotation(annotation: Annotation): Promise<void> {
  const store = await loadStore();
  const list = store.byUrl[annotation.url] ?? [];
  store.byUrl[annotation.url] = [...list, annotation];
  await saveStore(store);
}

export async function deleteAnnotation(url: string, annotationId: string): Promise<boolean> {
  const store = await loadStore();
  const list = store.byUrl[url];
  if (!list) return false;
  const next = list.filter((a) => a.id !== annotationId);
  if (next.length === list.length) return false;
  if (next.length === 0) {
    delete store.byUrl[url];
  } else {
    store.byUrl[url] = next;
  }
  await saveStore(store);
  return true;
}

export async function updateAnnotationExplanation(
  url: string,
  annotationId: string,
  explanation: string,
): Promise<boolean> {
  const store = await loadStore();
  const list = store.byUrl[url];
  if (!list) return false;
  let found = false;
  const trimmed = explanation.trim();
  store.byUrl[url] = list.map((a) => {
    if (a.id !== annotationId) return a;
    found = true;
    return {
      ...a,
      explanation: trimmed,
      lastEditedAt: new Date().toISOString(),
      failed: undefined,
    };
  });
  if (!found) return false;
  await saveStore(store);
  return true;
}
