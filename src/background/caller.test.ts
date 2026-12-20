import { describe, expect, it } from 'vitest';
import { resolveCaller } from './caller';

const ID = 'ext';
const ORIGIN = 'chrome-extension://ext/';

describe('resolveCaller', () => {
  it('rejects other extensions', () => {
    expect(resolveCaller({ id: 'other', url: `${ORIGIN}a.html` }, ID, ORIGIN)).toBeNull();
  });

  it('recognizes extension pages', () => {
    expect(resolveCaller({ id: ID, url: `${ORIGIN}src/popup/index.html` }, ID, ORIGIN)).toEqual({
      kind: 'extension',
    });
  });

  it('recognizes top-frame content scripts on supported platforms', () => {
    const sender = { id: ID, url: 'https://claude.ai/chat/1', tab: { id: 5 } as chrome.tabs.Tab, frameId: 0 };
    expect(resolveCaller(sender, ID, ORIGIN)).toEqual({ kind: 'content', tabId: 5, platform: 'claude' });
  });

  it('rejects sub-frames', () => {
    const sender = { id: ID, url: 'https://claude.ai/x', tab: { id: 5 } as chrome.tabs.Tab, frameId: 3 };
    expect(resolveCaller(sender, ID, ORIGIN)).toBeNull();
  });

  it('rejects pages that are not supported platforms', () => {
    const sender = { id: ID, url: 'https://example.com', tab: { id: 5 } as chrome.tabs.Tab, frameId: 0 };
    expect(resolveCaller(sender, ID, ORIGIN)).toBeNull();
  });
});