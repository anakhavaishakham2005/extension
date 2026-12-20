import { afterEach, describe, expect, it, vi } from 'vitest';
import { readEditableText, replaceEditableText } from './dom';

function editable(html: string): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('contenteditable', 'true');
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}

afterEach(() => {
  document.body.innerHTML = '';
  Reflect.deleteProperty(document, 'execCommand');
});

describe('readEditableText', () => {
  it('reads a textarea value', () => {
    const ta = document.createElement('textarea');
    ta.value = 'hello';
    expect(readEditableText(ta)).toBe('hello');
  });

  it('preserves paragraphs, line breaks and blank lines', () => {
    expect(readEditableText(editable('<p>a</p><p>b</p>'))).toBe('a\nb');
    expect(readEditableText(editable('<p>a<br>b</p>'))).toBe('a\nb');
    expect(readEditableText(editable('<p>a</p><p><br></p><p>b</p>'))).toBe('a\n\nb');
    expect(readEditableText(editable('abc<div>def</div>'))).toBe('abc\ndef');
  });

  it('ignores empty editors, trailing breaks and zero-width characters', () => {
    expect(readEditableText(editable('<p><br class="ProseMirror-trailingBreak"></p>'))).toBe('');
    expect(readEditableText(editable('<p>a\u200Bb</p>'))).toBe('ab');
  });
});

describe('replaceEditableText', () => {
  it('replaces a textarea value and fires one input event', () => {
    const ta = document.createElement('textarea');
    ta.value = 'old';
    document.body.appendChild(ta);
    const onInput = vi.fn();
    ta.addEventListener('input', onInput);

    expect(replaceEditableText(ta, 'new [name_1]')).toBe(true);
    expect(ta.value).toBe('new [name_1]');
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  it('replaces contenteditable text through the insertText fallback', () => {
    const el = editable('<p>old</p>');
    const exec = vi.fn((_command: string, _showUi?: boolean, value?: string) => {
      el.innerHTML = `<p>${value ?? ''}</p>`;
      return true;
    });
    Object.defineProperty(document, 'execCommand', { value: exec, configurable: true });

    expect(replaceEditableText(el, 'new text')).toBe(true);
    expect(exec).toHaveBeenCalledWith('insertText', false, 'new text');
  });

  it('returns false when the replacement cannot be applied', () => {
    Object.defineProperty(document, 'execCommand', { value: vi.fn(() => false), configurable: true });
    expect(replaceEditableText(editable('<p>old</p>'), 'x')).toBe(false);
  });
});