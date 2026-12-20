import { createSelectorAdapter } from './createSelectorAdapter';

export const geminiAdapter = createSelectorAdapter({
  platform: 'gemini',
  inputSelectors: [
    'rich-textarea div.ql-editor[contenteditable="true"]',
    'div.ql-editor[contenteditable="true"]',
    'rich-textarea [contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
  ],
  sendButtonSelectors: [
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button.send-button',
  ],
  assistantMessageSelectors: [
    'model-response message-content',
    'message-content',
    '.model-response-text',
  ],
  generatingSelectors: ['button[aria-label*="Stop"]', 'button[aria-label*="stop"]'],
});