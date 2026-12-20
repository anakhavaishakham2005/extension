import type { Platform } from '../shared/platform';
import type { DailyRecord } from '../shared/stats';
import type { DailyStore } from '../tracking/types';
import { getDb } from './database';

async function update(
  date: string,
  platform: Platform,
  mutate: (record: DailyRecord) => void,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('daily', 'readwrite');
  const key = `${date}|${platform}`;
  const record: DailyRecord = (await tx.store.get(key)) ?? {
    key,
    date,
    platform,
    activeMs: 0,
    prompts: 0,
    sessions: 0,
  };
  mutate(record);
  await tx.store.put(record);
  await tx.done;
}

export const dailyRepository: DailyStore & { getDay(date: string): Promise<DailyRecord[]> } = {
  addActiveMs: (date, platform, ms) =>
    update(date, platform, (r) => {
      r.activeMs += Math.round(ms);
    }),
  incrementPrompts: (date, platform) =>
    update(date, platform, (r) => {
      r.prompts += 1;
    }),
  incrementSessions: (date, platform) =>
    update(date, platform, (r) => {
      r.sessions += 1;
    }),
  async getDay(date) {
    const db = await getDb();
    return db.getAllFromIndex('daily', 'by-date', date);
  },
};