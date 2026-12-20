import { createSelectorAdapter } from './createSelectorAdapter';

export const chatgptAdapter = createSelectorAdapter({
  platform: 'chatgpt',
  inputSelectors: [
    '#prompt-textarea',
    'form div[contenteditable="true"]',
    'textarea[data-id="root"]',
    'form textarea',
  ],
  sendButtonSelectors: [
    'button[data-testid="send-button"]',
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
  ],
  assistantMessageSelectors: ['[data-message-author-role="assistant"]'],
  generatingSelectors: [
    'button[data-testid="stop-button"]',
    'button[aria-label*="Stop"]',
    'button[aria-label*="stop"]',
  ],
});