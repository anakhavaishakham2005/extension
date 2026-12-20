import { afterEach, describe, expect, it } from 'vitest';
import { chatgptAdapter } from './chatgpt';
import { claudeAdapter } from './claude';
import { geminiAdapter } from './gemini';

function render(html: string): void {
  document.body.innerHTML = html;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('chatgpt adapter', () => {
  it('finds input, send button, assistant messages and generating state', () => {
    render(
      `<form><div id="prompt-textarea" contenteditable="true"></div><button data-testid="send-button">Send</button></form>
       <div data-message-author-role="user">Q</div>
       <div data-message-author-role="assistant">A1</div>
       <div data-message-author-role="assistant">A2</div>`,
    );
    expect(chatgptAdapter.findInput()?.id).toBe('prompt-textarea');
    expect(chatgptAdapter.findSendButton()?.getAttribute('data-testid')).toBe('send-button');
    expect(chatgptAdapter.findAssistantMessages()).toHaveLength(2);
    expect(chatgptAdapter.isGenerating()).toBe(false);

    document.body.insertAdjacentHTML('beforeend', '<button data-testid="stop-button"></button>');
    expect(chatgptAdapter.isGenerating()).toBe(true);
  });
});

describe('claude adapter', () => {
  it('finds input, send button, assistant messages and generating state', () => {
    render(
      `<fieldset><div class="ProseMirror" contenteditable="true" role="textbox"></div></fieldset>
       <button aria-label="Send message"></button>
       <div data-testid="assistant-message">A1</div>`,
    );
    expect(claudeAdapter.findInput()?.className).toBe('ProseMirror');
    expect(claudeAdapter.findSendButton()?.getAttribute('aria-label')).toBe('Send message');
    expect(claudeAdapter.findAssistantMessages()).toHaveLength(1);
    expect(claudeAdapter.isGenerating()).toBe(false);

    document.body.insertAdjacentHTML('beforeend', '<button aria-label="Stop response"></button>');
    expect(claudeAdapter.isGenerating()).toBe(true);
  });
});

describe('gemini adapter', () => {
  it('finds input, send button, assistant messages and generating state', () => {
    render(
      `<rich-textarea><div class="ql-editor" contenteditable="true"></div></rich-textarea>
       <button aria-label="Send message"></button>
       <model-response><message-content>A1</message-content></model-response>`,
    );
    expect(geminiAdapter.findInput()?.className).toBe('ql-editor');
    expect(geminiAdapter.findSendButton()?.getAttribute('aria-label')).toBe('Send message');
    expect(geminiAdapter.findAssistantMessages()).toHaveLength(1);
    expect(geminiAdapter.isGenerating()).toBe(false);

    document.body.insertAdjacentHTML('beforeend', '<button aria-label="Stop response"></button>');
    expect(geminiAdapter.isGenerating()).toBe(true);
  });
});

describe('graceful degradation', () => {
  it('falls back to a visible textarea when known selectors fail', () => {
    render('<textarea></textarea>');
    for (const adapter of [chatgptAdapter, claudeAdapter, geminiAdapter]) {
      expect(adapter.findInput()?.tagName).toBe('TEXTAREA');
    }
  });

  it('returns empty results instead of throwing on an unknown page', () => {
    render('<p>nothing here</p>');
    for (const adapter of [chatgptAdapter, claudeAdapter, geminiAdapter]) {
      expect(adapter.findInput()).toBeNull();
      expect(adapter.findSendButton()).toBeNull();
      expect(adapter.findAssistantMessages()).toEqual([]);
      expect(adapter.isGenerating()).toBe(false);
    }
  });
});