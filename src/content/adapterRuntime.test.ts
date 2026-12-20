import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdapterRuntime, type AdapterCallbacks, type ResponseUpdate } from './adapterRuntime';
import { chatgptAdapter } from './adapters/chatgpt';

const PAGE = `<form><div id="prompt-textarea" contenteditable="true"></div><button data-testid="send-button">Send</button></form><main id="log"></main>`;

let runtime: AdapterRuntime | null = null;

function setup(callbacks: AdapterCallbacks = {}, html: string = PAGE): AdapterRuntime {
  document.body.innerHTML = html;
  runtime = new AdapterRuntime(chatgptAdapter, callbacks);
  runtime.start();
  return runtime;
}

function inputEl(): HTMLElement {
  return document.getElementById('prompt-textarea') as HTMLElement;
}

function pressEnter(el: HTMLElement, shiftKey = false): void {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey, bubbles: true }));
}

async function tick(ms: number): Promise<void> {
  await Promise.resolve();
  await vi.advanceTimersByTimeAsync(ms);
}

function addAssistantMessage(text: string): HTMLElement {
  const msg = document.createElement('div');
  msg.setAttribute('data-message-author-role', 'assistant');
  msg.textContent = text;
  document.getElementById('log')?.appendChild(msg);
  return msg;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  runtime?.stop();
  runtime = null;
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('AdapterRuntime', () => {
  it('binds the input and reports text on input events', () => {
    const onInputBound = vi.fn();
    const onInputText = vi.fn();
    setup({ onInputBound, onInputText });

    expect(onInputBound).toHaveBeenCalledWith(inputEl());
    inputEl().textContent = 'hello';
    inputEl().dispatchEvent(new Event('input', { bubbles: true }));
    expect(onInputText).toHaveBeenLastCalledWith('hello');
  });

  it('counts a submission when Enter is pressed and the input clears', async () => {
    const onPromptSubmitted = vi.fn();
    setup({ onPromptSubmitted });

    inputEl().textContent = 'hello';
    pressEnter(inputEl());
    inputEl().textContent = '';
    await tick(250);
    expect(onPromptSubmitted).toHaveBeenCalledTimes(1);
  });

  it('ignores Shift+Enter', async () => {
    const onPromptSubmitted = vi.fn();
    setup({ onPromptSubmitted });

    inputEl().textContent = 'hello';
    pressEnter(inputEl(), true);
    inputEl().textContent = '';
    await tick(500);
    expect(onPromptSubmitted).not.toHaveBeenCalled();
  });

  it('does not count a submission when the text stays in the input', async () => {
    const onPromptSubmitted = vi.fn();
    setup({ onPromptSubmitted });

    inputEl().textContent = 'hello';
    pressEnter(inputEl());
    await tick(3500);
    expect(onPromptSubmitted).not.toHaveBeenCalled();
  });

  it('counts a submission on send button click', async () => {
    const onPromptSubmitted = vi.fn();
    setup({ onPromptSubmitted });

    inputEl().textContent = 'hello';
    document
      .querySelector('[data-testid="send-button"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    inputEl().textContent = '';
    await tick(250);
    expect(onPromptSubmitted).toHaveBeenCalledTimes(1);
  });

  it('reports streaming updates and exactly one completion', async () => {
    const updates: ResponseUpdate[] = [];
    setup({ onResponse: (update) => updates.push(update) });

    const msg = addAssistantMessage('Hel');
    await tick(150);
    msg.textContent = 'Hello [name_1]';
    await tick(150);
    await tick(1200);

    const done = updates.filter((u) => u.complete);
    expect(updates.some((u) => !u.complete)).toBe(true);
    expect(done).toHaveLength(1);
    expect(done[0]?.text).toBe('Hello [name_1]');
    expect(done[0]?.live).toBe(true);
  });

  it('marks messages that existed at start as not live', async () => {
    const updates: ResponseUpdate[] = [];
    setup(
      { onResponse: (update) => updates.push(update) },
      `${PAGE}<div data-message-author-role="assistant">Old answer</div>`,
    );

    await tick(1200);
    const done = updates.filter((u) => u.complete);
    expect(done).toHaveLength(1);
    expect(done[0]?.live).toBe(false);
  });

  it('stops reporting after stop()', () => {
    const onInputText = vi.fn();
    const rt = setup({ onInputText });
    rt.stop();

    inputEl().textContent = 'hello';
    inputEl().dispatchEvent(new Event('input', { bubbles: true }));
    expect(onInputText).not.toHaveBeenCalled();
  });
});