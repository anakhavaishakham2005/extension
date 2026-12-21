import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabaseForTests } from './database';
import { dailyRepository } from './dailyRepository';

beforeEach(() => {
  resetDatabaseForTests();
  globalThis.indexedDB = new IDBFactory();
});

describe('dailyRepository', () => {
  it('accumulates time, prompts and sessions', async () => {
    await dailyRepository.addActiveMs('2026-01-05', 'claude', 1000);
    await dailyRepository.addActiveMs('2026-01-05', 'claude', 2500);
    await dailyRepository.incrementPrompts('2026-01-05', 'claude');
    await dailyRepository.incrementSessions('2026-01-05', 'claude');

    const [record] = await dailyRepository.getDay('2026-01-05');
    expect(record).toMatchObject({ platform: 'claude', activeMs: 3500, prompts: 1, sessions: 1 });
  });

  it('keeps platforms and dates separate', async () => {
    await dailyRepository.addActiveMs('2026-01-05', 'claude', 1000);
    await dailyRepository.addActiveMs('2026-01-05', 'gemini', 2000);
    await dailyRepository.addActiveMs('2026-01-06', 'claude', 3000);

    const day = await dailyRepository.getDay('2026-01-05');
    expect(day.map((r) => r.platform).sort()).toEqual(['claude', 'gemini']);
    expect((await dailyRepository.getDay('2026-01-06'))[0]?.activeMs).toBe(3000);
  });

  it('returns an empty list for a day without data', async () => {
    expect(await dailyRepository.getDay('2030-01-01')).toEqual([]);
  });

  it('queries a date range inclusively', async () => {
    for (const date of ['2026-01-04', '2026-01-05', '2026-01-06', '2026-01-07']) {
      await dailyRepository.addActiveMs(date, 'claude', 1000);
    }
    const rows = await dailyRepository.getRange('2026-01-05', '2026-01-06');
    expect(rows.map((r) => r.date).sort()).toEqual(['2026-01-05', '2026-01-06']);
  });
});