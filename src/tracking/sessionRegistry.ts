import { z } from 'zod';
import type { Platform } from '../shared/platform';
import { TabSessionSchema, type KeyValueStore, type TabSession } from './types';

const KEY = 'tabSessions';
const SessionMapSchema = z.record(z.string(), TabSessionSchema);
type SessionMap = z.infer<typeof SessionMapSchema>;

export class SessionRegistry {
  constructor(
    private readonly store: KeyValueStore,
    private readonly newId: () => string,
    private readonly now: () => number,
  ) {}

  private async load(): Promise<SessionMap> {
    const parsed = SessionMapSchema.safeParse(await this.store.get(KEY));
    return parsed.success ? parsed.data : {};
  }

  async get(tabId: number): Promise<TabSession | null> {
    return (await this.load())[String(tabId)] ?? null;
  }

  /** Returns the tab's session for this platform, creating a fresh one if none exists or the platform differs. */
  async ensure(tabId: number, platform: Platform): Promise<{ session: TabSession; created: boolean }> {
    const map = await this.load();
    const existing = map[String(tabId)];
    if (existing && existing.platform === platform) return { session: existing, created: false };
    const session: TabSession = { sessionId: this.newId(), platform, startedAt: this.now() };
    map[String(tabId)] = session;
    await this.store.set(KEY, map);
    return { session, created: true };
  }

  async end(tabId: number): Promise<TabSession | null> {
    const map = await this.load();
    const existing = map[String(tabId)];
    if (!existing) return null;
    delete map[String(tabId)];
    await this.store.set(KEY, map);
    return existing;
  }

  async list(): Promise<Array<{ tabId: number; session: TabSession }>> {
    const map = await this.load();
    return Object.entries(map).map(([id, session]) => ({ tabId: Number(id), session }));
  }
}