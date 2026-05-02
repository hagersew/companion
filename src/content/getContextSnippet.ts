/** Pull a bit of surrounding text for the model (not shown prominently to user). */
export function getContextSnippet(range: Range, maxLen = 1200): string {
  try {
    const root = range.commonAncestorContainer;
    let node: Node | null =
      root.nodeType === Node.ELEMENT_NODE
        ? (root as Element)
        : root.parentElement;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node instanceof HTMLElement) {
        const tag = node.tagName.toLowerCase();
        if (tag === 'p' || tag === 'article' || tag === 'section' || tag === 'main' || tag === 'li') {
          const t = node.innerText?.trim() ?? '';
          if (t.length > 40) return t.slice(0, maxLen);
        }
      }
      node = node.parentElement;
    }
    return (range.commonAncestorContainer.textContent ?? '').trim().slice(0, maxLen);
  } catch {
    return '';
  }
}
