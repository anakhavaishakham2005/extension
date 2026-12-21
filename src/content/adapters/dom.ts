const BLOCK_TAGS = new Set([
  'P', 'DIV', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'PRE', 'BLOCKQUOTE', 'TABLE', 'TR',
]);

export function isTextControl(el: HTMLElement): el is HTMLTextAreaElement | HTMLInputElement {
  return el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement;
}

export function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected || el.hidden) return false;
  if (typeof el.checkVisibility === 'function') return el.checkVisibility();
  const style = getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

export function queryFirstVisible(
  selectors: readonly string[],
  root: ParentNode = document,
): HTMLElement | null {
  for (const selector of selectors) {
    let candidates: NodeListOf<HTMLElement>;
    try {
      candidates = root.querySelectorAll<HTMLElement>(selector);
    } catch {
      continue; // invalid selector must never break the adapter
    }
    for (const el of candidates) {
      if (isVisible(el)) return el;
    }
  }
  return null;
}

/** Returns the elements of the first selector (in priority order) that matches anything. */
export function queryAllFirstMatching(
  selectors: readonly string[],
  root: ParentNode = document,
): HTMLElement[] {
  for (const selector of selectors) {
    try {
      const found = Array.from(root.querySelectorAll<HTMLElement>(selector));
      if (found.length > 0) return found;
    } catch {
      continue;
    }
  }
  return [];
}

/** Fallback when no known selector matches: the lowest visible editable on the page. */
export function findInputHeuristically(root: ParentNode = document): HTMLElement | null {
  const candidates = Array.from(
    root.querySelectorAll<HTMLElement>(
      'textarea, [contenteditable="true"], [contenteditable="plaintext-only"], [role="textbox"]',
    ),
  ).filter(isVisible);
  candidates.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom);
  return candidates[0] ?? null;
}

function isIgnorableBreak(br: HTMLElement): boolean {
  // A trailing <br> does not represent an extra line.
  return br.nextSibling === null;
}

function walk(node: Node, state: { out: string }): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      state.out += child.textContent ?? '';
      continue;
    }
    if (!(child instanceof HTMLElement)) continue;
    if (child.tagName === 'BR') {
      if (!isIgnorableBreak(child)) state.out += '\n';
      continue;
    }
    const isBlock = BLOCK_TAGS.has(child.tagName);
    if (isBlock && state.out !== '' && !state.out.endsWith('\n')) state.out += '\n';
    const before = state.out.length;
    walk(child, state);
    if (isBlock && (state.out.length === before || !state.out.endsWith('\n'))) state.out += '\n';
  }
}

/** Reads text from a textarea/input or a contenteditable, preserving line breaks. */
export function readEditableText(el: HTMLElement): string {
  if (isTextControl(el)) return el.value;
  const state = { out: '' };
  walk(el, state);
  let text = state.out;
  if (text.endsWith('\n')) text = text.slice(0, -1);
  return text.replace(/\u200B/g, '').replace(/\u00A0/g, ' ');
}

function sameText(a: string, b: string): boolean {
  const normalize = (value: string): string => value.replace(/\r\n/g, '\n').trimEnd();
  return normalize(a) === normalize(b);
}

function replaceInTextControl(el: HTMLTextAreaElement | HTMLInputElement, text: string): boolean {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  // Use the native setter so frameworks (React) notice the change.
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return el.value === text;
}

function tryPaste(el: HTMLElement, text: string): boolean {
  try {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    const paste = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    el.dispatchEvent(paste);
    return paste.defaultPrevented;
  } catch {
    return false;
  }
}

function replaceInContentEditable(el: HTMLElement, text: string): boolean {
  el.focus();
  const selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);

  // Editors such as ProseMirror handle paste well, so try that first.
  if (!tryPaste(el, text)) {
    if (typeof document.execCommand !== 'function') return false;
    if (!document.execCommand('insertText', false, text)) return false;
  }
  return sameText(readEditableText(el), text);
}

/** Replaces the entire content of an input. Returns true only if the new content was verified. */
export function replaceEditableText(el: HTMLElement, text: string): boolean {
  return isTextControl(el) ? replaceInTextControl(el, text) : replaceInContentEditable(el, text);
}