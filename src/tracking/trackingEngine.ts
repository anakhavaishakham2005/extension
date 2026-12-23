import { z } from 'zod';
import { PlatformSchema, type Platform } from '../shared/platform';
import type { SessionRegistry } from './sessionRegistry';
import { creditableMs, localDateKey, splitByLocalDay } from './time';
import type { DailyStore, KeyValueStore, TabSession } from './types';

const STATE_KEY = 'trackingState';
const PROMPT_IDS_KEY = 'recentPromptIds';
const MAX_PROMPT_IDS = 100;
/** Gaps longer than this between saves are treated as sleep/suspension and not credited. */
export const MAX_CREDIT_GAP_MS = 150_000;

const TrackingStateSchema = z.object({
  tabId: z.number(),
  sessionId: z.string(),
  platform: PlatformSchema,
  lastSavedAt: z.number(),
});
type TrackingState = z.infer<typeof TrackingStateSchema>;

export interface TrackingDeps {
  now(): number;
  sessions: SessionRegistry;
  kv: KeyValueStore;
  daily: DailyStore;
  /** The active tab of the focused, visible window while the user is not idle; otherwise null. */
  getActiveTabId(): Promise<number | null>;
  /** The platform the tab is currently showing, or null if it is not a supported platform. */
  getTabPlatform(tabId: number): Promise<Platform | null>;
  /** Called after a tab session ended (tab closed, platform changed or disabled), e.g. to delete its mappings. */
  onSessionEnded?: (tabId: number, session: TabSession) => Promise<void>;
}

/**
 * Not safe for concurrent use: callers must serialize calls
 * (see src/background/tracking.ts).
 */
export class TrackingEngine {
  constructor(private readonly deps: TrackingDeps) {}

  private async readState(): Promise<TrackingState | null> {
    const parsed = TrackingStateSchema.safeParse(await this.deps.kv.get(STATE_KEY));
    return parsed.success ? parsed.data : null;
  }

  /** Credits the time since the last save to the running segment. */
  private async creditRunning(now: number): Promise<TrackingState | null> {
    const state = await this.readState();
    if (!state) return null;
    const ms = creditableMs(state.lastSavedAt, now, MAX_CREDIT_GAP_MS);
    if (ms > 0) {
      for (const part of splitByLocalDay(state.lastSavedAt, now)) {
        await this.deps.daily.addActiveMs(part.date, state.platform, part.ms);
      }
    }
    const updated: TrackingState = { ...state, lastSavedAt: now };
    await this.deps.kv.set(STATE_KEY, updated);
    return updated;
  }

  /** Brings the running segment in line with what is currently active. */
  async reconcile(): Promise<void> {
    const now = this.deps.now();
    const state = await this.creditRunning(now);
    const tabId = await this.deps.getActiveTabId();
    const session = tabId === null ? null : await this.deps.sessions.get(tabId);

    if (state && session && state.sessionId === session.sessionId) return;
    if (state) await this.deps.kv.remove(STATE_KEY);
    if (session && tabId !== null) {
      const next: TrackingState = {
        tabId,
        sessionId: session.sessionId,
        platform: session.platform,
        lastSavedAt: now,
      };
      await this.deps.kv.set(STATE_KEY, next);
    }
  }

  async tabHello(tabId: number, platform: Platform): Promise<TabSession> {
    const existing = await this.deps.sessions.get(tabId);
    if (existing && existing.platform !== platform) await this.endSession(tabId);
    const { session, created } = await this.deps.sessions.ensure(tabId, platform);
    if (created) {
      await this.deps.daily.incrementSessions(localDateKey(this.deps.now()), platform);
    }
    await this.reconcile();
    return session;
  }

  async endSession(tabId: number): Promise<void> {
    const state = await this.creditRunning(this.deps.now());
    if (state?.tabId === tabId) await this.deps.kv.remove(STATE_KEY);
    const ended = await this.deps.sessions.end(tabId);
    if (ended) {
      try {
        await this.deps.onSessionEnded?.(tabId, ended);
      } catch {
        // A cleanup problem must not break tracking; leftovers are removed by the startup sweep.
      }
    }
    await this.reconcile();
  }

  /** Ends the tab's session if the tab no longer shows the session's platform. */
  async validateTab(tabId: number): Promise<void> {
    const session = await this.deps.sessions.get(tabId);
    if (!session) return;
    const platform = await this.deps.getTabPlatform(tabId);
    if (platform !== session.platform) await this.endSession(tabId);
    else await this.reconcile();
  }

  async endPlatform(platform: Platform): Promise<void> {
    for (const { tabId, session } of await this.deps.sessions.list()) {
      if (session.platform === platform) await this.endSession(tabId);
    }
  }

  /** Ends sessions of tabs that no longer exist. */
  async prune(openTabIds: ReadonlySet<number>): Promise<void> {
    for (const { tabId } of await this.deps.sessions.list()) {
      if (!openTabIds.has(tabId)) await this.endSession(tabId);
    }
  }

  /** Counts one submitted prompt. Returns false for unknown tabs and duplicate event ids. */
  async recordPrompt(tabId: number, eventId: string): Promise<boolean> {
    const session = await this.deps.sessions.get(tabId);
    if (!session) return false;
    const parsed = z.array(z.string()).safeParse(await this.deps.kv.get(PROMPT_IDS_KEY));
    const ids = parsed.success ? parsed.data : [];
    if (ids.includes(eventId)) return false;
    await this.deps.kv.set(PROMPT_IDS_KEY, [...ids, eventId].slice(-MAX_PROMPT_IDS));
    await this.deps.daily.incrementPrompts(localDateKey(this.deps.now()), session.platform);
    return true;
  }

  async getActivePlatform(): Promise<Platform | null> {
    return (await this.readState())?.platform ?? null;
  }
}