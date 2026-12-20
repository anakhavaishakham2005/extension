import { detectPlatform, type Platform } from '../shared/platform';

export type Caller =
  | { kind: 'extension' }
  | { kind: 'content'; tabId: number; platform: Platform };

/** Identifies who sent a message. Returns null for anything we do not trust. */
export function resolveCaller(
  sender: chrome.runtime.MessageSender,
  extensionId: string,
  extensionOrigin: string,
): Caller | null {
  if (sender.id !== extensionId) return null;
  const url = sender.url ?? '';
  if (url.startsWith(extensionOrigin)) return { kind: 'extension' };

  const tabId = sender.tab?.id;
  const platform = detectPlatform(url);
  if (tabId !== undefined && platform !== null && sender.frameId === 0) {
    return { kind: 'content', tabId, platform };
  }
  return null;
}