import { detectPlatform, type Platform } from '../shared/platform';
import type { KeyValueStore } from '../tracking/types';

/** User counts as idle after this many seconds without input. */
export const IDLE_SECONDS = 600;

export const chromeSessionStore: KeyValueStore = {
  async get(key) {
    const result = await chrome.storage.session.get(key);
    return result[key];
  },
  async set(key, value) {
    await chrome.storage.session.set({ [key]: value });
  },
  async remove(key) {
    await chrome.storage.session.remove(key);
  },
};

/**
 * Active tab of the browser window while the user is active.
 * `ignoreFocus` is used while the toolbar popup is open, because the popup takes window focus.
 */
export async function getActiveTabId(options: { ignoreFocus?: boolean } = {}): Promise<number | null> {
  if (typeof chrome.idle?.queryState === 'function') {
    const idleState = await chrome.idle.queryState(IDLE_SECONDS);
    if (idleState !== 'active') return null;
  }

  let win: chrome.windows.Window;
  try {
    win = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
  } catch {
    return null;
  }
  if (win.id === undefined || win.state === 'minimized') return null;
  if (!win.focused && options.ignoreFocus !== true) return null;

  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  return tab?.id ?? null;
}

export async function getTabPlatform(tabId: number): Promise<Platform | null> {
  try {
    const tab = await chrome.tabs.get(tabId);
    return tab.url ? detectPlatform(tab.url) : null;
  } catch {
    return null;
  }
}