import { MappingManager } from '../mapping/mappingManager';
import type { MappingSummary, MaskItem } from '../shared/mapping';
import type { Platform } from '../shared/platform';
import { chromeSessionStore } from './browserEnv';
import { sessionRegistry } from './sessions';

const manager = new MappingManager(chromeSessionStore, () => Date.now());

/** The caller's current session, or null when the tab has none (for example a disabled platform). */
async function scopeFor(tabId: number, platform: Platform) {
  const session = await sessionRegistry.get(tabId);
  if (!session || session.platform !== platform) return null;
  return { tabId, sessionId: session.sessionId, platform };
}

/**
 * Temporary placeholder mappings. The tab id comes from the message sender and the session from the
 * registry, so a page can only ever reach its own tab's mapping.
 */
export const mappingApi = {
  /** One placeholder per item, or null when the tab has no active session. */
  async assign(tabId: number, platform: Platform, items: readonly MaskItem[]): Promise<Array<string | null> | null> {
    const scope = await scopeFor(tabId, platform);
    return scope ? manager.assign(scope, items) : null;
  },

  /** The placeholders `assign` would give, without storing anything; null when the tab has no session. */
  async preview(tabId: number, platform: Platform, items: readonly MaskItem[]): Promise<Array<string | null> | null> {
    const scope = await scopeFor(tabId, platform);
    return scope ? manager.preview(scope, items) : null;
  },

  /** Original values for known placeholders, or null when the tab has no active session. */
  async resolve(tabId: number, platform: Platform, placeholders: readonly string[]): Promise<Record<string, string> | null> {
    const scope = await scopeFor(tabId, platform);
    return scope ? manager.resolve(scope, placeholders) : null;
  },

  summary: (): Promise<MappingSummary[]> => manager.summary(),
  clearAll: (): Promise<number> => manager.clearAll(),
  clearSession: (tabId: number, sessionId: string): Promise<void> => manager.clearSession(tabId, sessionId),

  /** Removes mappings whose session no longer exists. */
  async sweep(): Promise<number> {
    const live = (await sessionRegistry.list()).map(({ tabId, session }) => ({ tabId, sessionId: session.sessionId }));
    return manager.sweep(live);
  },
};