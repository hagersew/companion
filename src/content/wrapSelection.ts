const HIGHLIGHT_STYLE = {
  backgroundColor: 'rgba(199, 210, 254, 0.55)',
  outline: 'none',
  borderRadius: '2px',
  boxDecorationBreak: 'clone',
  WebkitBoxDecorationBreak: 'clone',
} as const;

function applyHighlightStyles(el: HTMLElement): void {
  Object.assign(el.style, HIGHLIGHT_STYLE);
}

/**
 * Wraps the current selection in a span. Handles ranges that cross elements via extractContents.
 */
export function wrapSelectionWithId(companionId: string): { quote: string } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;

  const range = sel.getRangeAt(0);
  if (range.collapsed) return null;

  const quote = range.cloneContents().textContent?.trim() ?? '';
  if (!quote) return null;

  const span = document.createElement('span');
  span.setAttribute('data-companion-id', companionId);
  applyHighlightStyles(span);

  try {
    range.surroundContents(span);
  } catch {
    try {
      const contents = range.extractContents();
      span.appendChild(contents);
      range.insertNode(span);
    } catch {
      sel.removeAllRanges();
      return null;
    }
  }

  sel.removeAllRanges();
  return { quote };
}

/** Removes the highlight wrapper span while keeping its text in the document. */
export function removeCompanionHighlight(id: string): void {
  const el = document.querySelector(`[data-companion-id="${CSS.escape(id)}"]`);
  if (!(el instanceof HTMLElement)) return;
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
}

export function scrollToCompanionId(id: string): void {
  const el = document.querySelector(`[data-companion-id="${CSS.escape(id)}"]`);
  if (el instanceof HTMLElement) {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const prev = el.style.boxShadow;
    el.style.transition = 'box-shadow 0.2s ease';
    el.style.boxShadow = '0 0 0 3px rgba(99, 102, 241, 0.65)';
    window.setTimeout(() => {
      el.style.boxShadow = prev;
    }, 1200);
  }
}
