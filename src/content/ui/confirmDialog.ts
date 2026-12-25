import type { Confidence } from '../../detection/types';

export interface DialogRow {
  id: number;
  label: string;
  /** Already safe to show (see `redactForDisplay`). */
  display: string;
  count: number;
  confidence: Confidence;
  placeholder: string | null;
}

export interface DialogCallbacks {
  onSelectionChange(selectedIds: number[]): void;
  onMask(selectedIds: number[]): void;
  onCancel(): void;
}

export interface ShowOptions {
  /** False when placeholders cannot be prepared; the Mask button is then disabled. */
  maskEnabled?: boolean;
  notice?: string;
}

export interface ConfirmDialog {
  show(rows: readonly DialogRow[], callbacks: DialogCallbacks, options?: ShowOptions): void;
  setPlaceholders(placeholders: ReadonlyMap<number, string | null>): void;
  showResult(text: string): void;
  hide(): void;
  isOpen(): boolean;
}

type Style = Record<string, string>;

/** Creates an element and styles it through the CSS object model, which page security policies allow. */
function h<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  style: Style = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = doc.createElement(tag);
  for (const [name, value] of Object.entries(style)) el.style.setProperty(name, value);
  if (text !== undefined) el.textContent = text; // text only: never HTML
  return el;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const CARD: Style = {
  position: 'fixed',
  right: '24px',
  bottom: '24px',
  width: '380px',
  'max-width': 'calc(100vw - 48px)',
  'max-height': '70vh',
  'overflow-y': 'auto',
  'box-sizing': 'border-box',
  padding: '16px',
  background: '#ffffff',
  color: '#111827',
  border: '1px solid #d1d5db',
  'border-radius': '12px',
  'box-shadow': '0 10px 30px rgba(0,0,0,0.25)',
  font: `14px/1.4 ${FONT}`,
  'z-index': '2147483647',
};

const BUTTON: Style = {
  padding: '8px 14px',
  'border-radius': '8px',
  border: '1px solid #d1d5db',
  background: '#f3f4f6',
  color: '#111827',
  font: `600 13px ${FONT}`,
  cursor: 'pointer',
};

const PRIMARY: Style = { ...BUTTON, background: '#111827', color: '#ffffff', border: '1px solid #111827' };

/**
 * The confirmation popup. It lives in a closed shadow root (page scripts cannot read it), never takes
 * focus from the prompt box, and renders every value as plain text.
 */
export function createConfirmDialog(doc: Document = document): ConfirmDialog & { root(): ShadowRoot | null } {
  let host: HTMLElement | null = null;
  let shadow: ShadowRoot | null = null;

  let rows: DialogRow[] = [];
  let callbacks: DialogCallbacks | null = null;
  const checked = new Set<number>();
  const placeholders = new Map<number, string | null>();
  const placeholderEls = new Map<number, HTMLElement>();
  const checkboxes = new Map<number, HTMLInputElement>();
  let maskButton: HTMLButtonElement | null = null;
  let master: HTMLInputElement | null = null;
  let maskEnabled = true;

  const selectedIds = (): number[] => rows.filter((r) => checked.has(r.id)).map((r) => r.id);

  function refresh(): void {
    for (const row of rows) {
      const el = placeholderEls.get(row.id);
      if (!el) continue;
      el.textContent = checked.has(row.id) ? `\u2192 ${placeholders.get(row.id) ?? '\u2026'}` : 'Kept as typed';
      el.style.setProperty('color', checked.has(row.id) ? '#4338ca' : '#6b7280');
    }
    const n = selectedIds().length;
    if (maskButton) {
      maskButton.textContent = `Mask selected (${n})`;
      const enabled = n > 0 && maskEnabled;
      maskButton.disabled = !enabled;
      maskButton.style.setProperty('opacity', enabled ? '1' : '0.5');
      maskButton.style.setProperty('cursor', enabled ? 'pointer' : 'not-allowed');
    }
    if (master) {
      master.checked = n === rows.length;
      master.indeterminate = n > 0 && n < rows.length;
    }
  }

  function mount(): HTMLElement {
    hide();
    host = doc.createElement('div');
    host.setAttribute('data-aipg-dialog', 'true');
    shadow = host.attachShadow({ mode: 'closed' });
    const card = h(doc, 'div', CARD);
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'AI Privacy Guard: sensitive information detected');
    // Keystrokes inside the popup must not reach the AI site's keyboard shortcuts.
    for (const type of ['keydown', 'keyup', 'keypress']) card.addEventListener(type, (e) => e.stopPropagation());
    shadow.append(card);
    (doc.body ?? doc.documentElement).append(host);
    return card;
  }

  function hide(): void {
    host?.remove();
    host = null;
    shadow = null;
    callbacks = null;
    rows = [];
    checked.clear();
    placeholders.clear();
    placeholderEls.clear();
    checkboxes.clear();
    maskButton = null;
    master = null;
  }

  function show(newRows: readonly DialogRow[], newCallbacks: DialogCallbacks, options: ShowOptions = {}): void {
    const card = mount();
    rows = [...newRows];
    callbacks = newCallbacks;
    maskEnabled = options.maskEnabled ?? true;
    for (const row of rows) {
      checked.add(row.id);
      placeholders.set(row.id, row.placeholder);
    }

    card.append(
      h(doc, 'div', { 'font-weight': '700', 'font-size': '15px' }, `Sensitive information detected (${rows.length})`),
      h(
        doc,
        'div',
        { color: '#4b5563', 'font-size': '12px', margin: '4px 0 10px' },
        'Checked items will be replaced with placeholders before you send. Everything stays on this computer.',
      ),
    );
    if (options.notice) {
      card.append(h(doc, 'div', { color: '#b91c1c', 'font-size': '12px', 'margin-bottom': '8px' }, options.notice));
    }

    const masterLabel = h(doc, 'label', { display: 'flex', gap: '8px', 'align-items': 'center', 'margin-bottom': '6px', 'font-size': '12px', color: '#374151' });
    master = h(doc, 'input');
    master.type = 'checkbox';
    master.addEventListener('change', () => {
      if (master?.checked) rows.forEach((r) => checked.add(r.id));
      else checked.clear();
      for (const [id, box] of checkboxes) box.checked = checked.has(id);
      refresh();
      callbacks?.onSelectionChange(selectedIds());
    });
    masterLabel.append(master, doc.createTextNode('Select all'));
    card.append(masterLabel);

    const list = h(doc, 'div', { display: 'flex', 'flex-direction': 'column', gap: '8px' });
    for (const row of rows) {
      const label = h(doc, 'label', {
        display: 'flex',
        gap: '8px',
        'align-items': 'flex-start',
        padding: '8px',
        border: '1px solid #e5e7eb',
        'border-radius': '8px',
        cursor: 'pointer',
      });
      const box = h(doc, 'input', { 'margin-top': '3px' });
      box.type = 'checkbox';
      box.checked = true;
      box.addEventListener('change', () => {
        if (box.checked) checked.add(row.id);
        else checked.delete(row.id);
        refresh();
        callbacks?.onSelectionChange(selectedIds());
      });
      checkboxes.set(row.id, box);

      const body = h(doc, 'div', { 'min-width': '0', 'word-break': 'break-word' });
      const title = `${row.label}: ${row.display}${row.count > 1 ? ` \u00d7${row.count}` : ''}`;
      body.append(h(doc, 'div', {}, title));
      const placeholderEl = h(doc, 'div', { 'font-size': '12px', 'font-family': 'ui-monospace, Consolas, monospace' });
      placeholderEls.set(row.id, placeholderEl);
      body.append(placeholderEl);
      if (row.confidence !== 'high') {
        body.append(h(doc, 'div', { 'font-size': '11px', color: '#92400e' }, 'Possible match: please check'));
      }
      label.append(box, body);
      list.append(label);
    }
    card.append(list);

    const footer = h(doc, 'div', { display: 'flex', gap: '8px', 'justify-content': 'flex-end', 'margin-top': '12px' });
    const cancel = h(doc, 'button', BUTTON, 'Cancel');
    cancel.type = 'button';
    cancel.addEventListener('click', () => callbacks?.onCancel());
    maskButton = h(doc, 'button', PRIMARY, 'Mask selected');
    maskButton.type = 'button';
    maskButton.addEventListener('click', () => {
      const ids = selectedIds();
      if (ids.length === 0 || !maskEnabled) return;
      if (maskButton) maskButton.disabled = true; // no double clicks
      callbacks?.onMask(ids);
    });
    footer.append(cancel, maskButton);
    card.append(footer);
    refresh();
  }

  function setPlaceholders(values: ReadonlyMap<number, string | null>): void {
    for (const [id, value] of values) placeholders.set(id, value);
    refresh();
  }

  function showResult(text: string): void {
    if (!host || !shadow) return;
    const card = shadow.firstElementChild;
    if (!card) return;
    card.replaceChildren();
    const close = h(doc, 'button', PRIMARY, 'Close');
    close.type = 'button';
    close.addEventListener('click', () => hide());
    card.append(
      h(doc, 'div', { 'font-weight': '700', 'font-size': '15px', 'margin-bottom': '6px' }, 'AI Privacy Guard'),
      h(doc, 'div', { 'margin-bottom': '12px', 'word-break': 'break-word' }, text),
      h(doc, 'div', { display: 'flex', 'justify-content': 'flex-end' }),
    );
    card.lastElementChild?.append(close);
  }

  return { show, setPlaceholders, showResult, hide, isOpen: () => host !== null, root: () => shadow };
}