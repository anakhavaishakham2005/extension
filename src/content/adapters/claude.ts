import { createSelectorAdapter } from './createSelectorAdapter';

export const claudeAdapter = createSelectorAdapter({
  platform: 'claude',
  inputSelectors: [
    'div[contenteditable="true"][role="textbox"]',
    'div.ProseMirror[contenteditable="true"]',
    '[data-testid="chat-input"]',
    'fieldset div[contenteditable="true"]',
  ],
  sendButtonSelectors: [
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button[data-testid="send-button"]',
  ],
  assistantMessageSelectors: [
    '[data-testid="assistant-message"]',
    '.font-claude-response',
    '.font-claude-message',
    '[data-is-streaming]',
  ],
  generatingSelectors: [
    '[data-is-streaming="true"]',
    'button[aria-label*="Stop"]',
    'button[aria-label*="stop"]',
  ],
});