import { afterEach, describe, expect, it, vi } from 'vitest';
import { createConfirmDialog, type DialogRow, type ShowOptions } from './confirmDialog';

const ROWS: DialogRow[] = [
  { id: 0, label: 'Name', display: 'Rahul', count: 1, confidence: 'medium', placeholder: '[name_1]' },
  { id: 1, label: 'Email address', display: 'rahul@gmail.com', count: 2, confidence: 'high', placeholder: '[email_1]' },
];

function callbacks() {
  return {
    onSelectionChange: vi.fn<(ids: number[]) => void>(),
    onMask: vi.fn<(ids: number[]) => void>(),
    onCancel: vi.fn<() => void>(),
  };
}

function open(rows: DialogRow[] = ROWS, cb = callbacks(), options: ShowOptions = {}) {
  const dialog = createConfirmDialog(document);
  dialog.show(rows, cb, options);
  const root = dialog.root() as ShadowRoot;
  const boxes = (): HTMLInputElement[] => [...root.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
  const button = (name: string): HTMLButtonElement | undefined =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.startsWith(name));
  return { dialog, root, cb, boxes, button };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('confirm dialog', () => {
  it('lists each item with its category, value and placeholder, all checked', () => {
    const { root, boxes } = open();
    const text = root.textContent ?? '';
    expect(text).toContain('Sensitive information detected (2)');
    expect(text).toContain('Name: Rahul');
    expect(text).toContain('Email address: rahul@gmail.com \u00d72');
    expect(text).toContain('\u2192 [name_1]');
    expect(text).toContain('\u2192 [email_1]');
    expect(text).toContain('Possible match');
    const [master, ...items] = boxes();
    expect(items.every((b) => b.checked)).toBe(true);
    expect(master?.checked).toBe(true);
  });

  it('shows values as plain text, never as HTML', () => {
    const { root } = open([
      { id: 0, label: 'Name', display: '<img src=x onerror=alert(1)>', count: 1, confidence: 'high', placeholder: '[name_1]' },
    ]);
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('keeps its content out of the page DOM and away from page keyboard shortcuts', () => {
    const { root } = open();
    expect(document.body.textContent).not.toContain('rahul@gmail.com');

    const onKey = vi.fn();
    document.addEventListener('keydown', onKey);
    root.querySelector('[role=dialog]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true, composed: true }));
    expect(onKey).not.toHaveBeenCalled();
    document.removeEventListener('keydown', onKey);
  });

  it('unchecking keeps that item as typed and reports the selection', () => {
    const { root, boxes, button, cb } = open();
    boxes()[1]?.click(); // first item
    expect(cb.onSelectionChange).toHaveBeenLastCalledWith([1]);
    expect(root.textContent).toContain('Kept as typed');
    expect(button('Mask selected')?.textContent).toBe('Mask selected (1)');

    boxes()[2]?.click(); // second item
    expect(cb.onSelectionChange).toHaveBeenLastCalledWith([]);
    expect(button('Mask selected')?.disabled).toBe(true);
  });

  it('"Select all" checks and unchecks every item', () => {
    const { boxes, cb } = open();
    boxes()[0]?.click();
    expect(boxes().every((b) => !b.checked)).toBe(true);
    expect(cb.onSelectionChange).toHaveBeenLastCalledWith([]);
    boxes()[0]?.click();
    expect(boxes().every((b) => b.checked)).toBe(true);
    expect(cb.onSelectionChange).toHaveBeenLastCalledWith([0, 1]);
  });

  it('Mask reports the selected items once; Cancel reports cancel', () => {
    const { button, cb } = open();
    button('Mask selected')?.click();
    expect(cb.onMask).toHaveBeenCalledWith([0, 1]);
    expect(button('Mask selected')?.disabled).toBe(true);

    const second = open();
    second.button('Cancel')?.click();
    expect(second.cb.onCancel).toHaveBeenCalledTimes(1);
  });

  it('updates placeholders and can disable masking with a notice', () => {
    const { dialog, root } = open();
    dialog.setPlaceholders(new Map([[0, '[name_2]']]));
    expect(root.textContent).toContain('\u2192 [name_2]');

    const blocked = open(ROWS, callbacks(), { maskEnabled: false, notice: 'Placeholders are not available' });
    expect(blocked.root.textContent).toContain('Placeholders are not available');
    expect(blocked.button('Mask selected')?.disabled).toBe(true);
  });

  it('shows a result message with a close button, and hides cleanly', () => {
    const { dialog, root, button } = open();
    dialog.showResult('All done');
    expect(root.textContent).toContain('All done');
    button('Close')?.click();
    expect(dialog.isOpen()).toBe(false);
    expect(document.querySelector('[data-aipg-dialog]')).toBeNull();
  });
});