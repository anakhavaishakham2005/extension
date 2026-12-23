import { describe, expect, it } from 'vitest';
import { MAX_ENTRIES_PER_SESSION } from '../shared/mapping';
import { createMemoryStore } from '../test/memory';
import type { KeyValueStore } from '../tracking/types';
import { MappingManager, type SessionScope } from './mappingManager';

const scope = (tabId: number, sessionId: string, platform: SessionScope['platform'] = 'chatgpt'): SessionScope => ({
  tabId,
  sessionId,
  platform,
});

function make() {
  const base = createMemoryStore();
  const writtenKeys = new Set<string>();
  const kv: KeyValueStore = {
    get: (key) => base.get(key),
    set: async (key, value) => {
      writtenKeys.add(key);
      await base.set(key, value);
    },
    remove: (key) => base.remove(key),
  };
  return { kv, base, writtenKeys, manager: new MappingManager(kv, () => 1000) };
}

describe('assign', () => {
  it('gives the same value the same placeholder and counts per category', async () => {
    const { manager } = make();
    const s = scope(1, 's1');
    const first = await manager.assign(s, [
      { category: 'name', value: 'Rahul' },
      { category: 'email', value: 'rahul@gmail.com' },
      { category: 'phone', value: '9876543210' },
      { category: 'name', value: 'Priya' },
      { category: 'name', value: 'Rahul' },
    ]);
    expect(first).toEqual(['[name_1]', '[email_1]', '[phone_1]', '[name_2]', '[name_1]']);

    const later = await manager.assign(s, [{ category: 'name', value: 'rahul' }, { category: 'name', value: 'Anita' }]);
    expect(later).toEqual(['[name_1]', '[name_3]']);
  });

  it('recognizes the same value written differently and shares the phone counter', async () => {
    const { manager } = make();
    const s = scope(1, 's1');
    const result = await manager.assign(s, [
      { category: 'phone', value: '+91 98765 43210' },
      { category: 'phone', value: '9876543210' },
      { category: 'intl_phone', value: '+1 (415) 555-2671' },
    ]);
    expect(result).toEqual(['[phone_1]', '[phone_1]', '[phone_2]']);
  });

  it('treats secrets case-sensitively', async () => {
    const { manager } = make();
    const result = await manager.assign(scope(1, 's1'), [
      { category: 'password', value: 'Hunter2!' },
      { category: 'password', value: 'hunter2!' },
    ]);
    expect(result).toEqual(['[password_1]', '[password_2]']);
  });

  it('never hands out the same placeholder twice for parallel requests', async () => {
    const { manager } = make();
    const s = scope(1, 's1');
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => manager.assign(s, [{ category: 'name', value: `Person${i}` }])),
    );
    const placeholders = results.map((r) => r[0]);
    expect(new Set(placeholders).size).toBe(20);
    expect(placeholders.sort()).toEqual(Array.from({ length: 20 }, (_, i) => `[name_${i + 1}]`).sort());
  });

  it('returns null for empty values, over-long values and a full session', async () => {
    const { manager } = make();
    const s = scope(1, 's1');
    expect(await manager.assign(s, [{ category: 'name', value: '   ' }])).toEqual([null]);
    expect(await manager.assign(s, [{ category: 'private_key', value: 'x'.repeat(20_001) }])).toEqual([null]);

    const many = Array.from({ length: MAX_ENTRIES_PER_SESSION + 1 }, (_, i) => ({ category: 'name' as const, value: `n${i}` }));
    const result = await manager.assign(s, many);
    expect(result[MAX_ENTRIES_PER_SESSION - 1]).toBe(`[name_${MAX_ENTRIES_PER_SESSION}]`);
    expect(result[MAX_ENTRIES_PER_SESSION]).toBeNull();
    // Already-known values still resolve when the session is full.
    expect(await manager.assign(s, [{ category: 'name', value: 'n0' }])).toEqual(['[name_1]']);
  });
});

describe('isolation', () => {
  it('keeps tabs, platforms and sessions apart even for identical values', async () => {
    const { manager } = make();
    const item = [{ category: 'name' as const, value: 'Rahul' }];
    const other = [{ category: 'name' as const, value: 'Meera' }];

    expect(await manager.assign(scope(1, 's1', 'chatgpt'), item)).toEqual(['[name_1]']);
    expect(await manager.assign(scope(2, 's2', 'claude'), item)).toEqual(['[name_1]']);
    expect(await manager.assign(scope(2, 's2', 'claude'), other)).toEqual(['[name_2]']);

    // Same tab, new session (tab navigated and came back): a fresh start.
    expect(await manager.assign(scope(1, 's9', 'chatgpt'), other)).toEqual(['[name_1]']);

    expect(await manager.resolve(scope(1, 's1', 'chatgpt'), ['[name_1]', '[name_2]'])).toEqual({ '[name_1]': 'Rahul' });
    expect(await manager.resolve(scope(2, 's2', 'claude'), ['[name_1]', '[name_2]'])).toEqual({
      '[name_1]': 'Rahul',
      '[name_2]': 'Meera',
    });
    expect(await manager.resolve(scope(1, 's9', 'chatgpt'), ['[name_1]'])).toEqual({ '[name_1]': 'Meera' });
  });

  it('does not resolve with a wrong session id or platform', async () => {
    const { manager } = make();
    await manager.assign(scope(1, 's1', 'chatgpt'), [{ category: 'email', value: 'a@b.com' }]);
    expect(await manager.resolve(scope(1, 'old-session', 'chatgpt'), ['[email_1]'])).toEqual({});
    expect(await manager.resolve(scope(1, 's1', 'gemini'), ['[email_1]'])).toEqual({});
  });

  it('stores records under tab + session + platform keys only', async () => {
    const { manager, writtenKeys } = make();
    await manager.assign(scope(7, 'abc', 'gemini'), [{ category: 'name', value: 'Rahul' }]);
    expect([...writtenKeys].sort()).toEqual(['map:7:abc:gemini', 'mappingIndex']);
  });
});

describe('resolve', () => {
  it('returns originals for known placeholders and skips unknown ones', async () => {
    const { manager } = make();
    const s = scope(1, 's1');
    await manager.assign(s, [
      { category: 'name', value: 'Rahul' },
      { category: 'email', value: 'rahul@gmail.com' },
    ]);
    expect(await manager.resolve(s, ['[name_1]', '[email_1]', '[name_9]', 'garbage'])).toEqual({
      '[name_1]': 'Rahul',
      '[email_1]': 'rahul@gmail.com',
    });
  });
});

describe('cleanup', () => {
  it('summary shows counts only, never values', async () => {
    const { manager } = make();
    await manager.assign(scope(1, 's1'), [{ category: 'name', value: 'Rahul Menon' }]);
    const summary = await manager.summary();
    expect(summary).toEqual([{ tabId: 1, sessionId: 's1', platform: 'chatgpt', createdAt: 1000, entries: 1 }]);
    expect(JSON.stringify(summary)).not.toContain('Rahul');
  });

  it('clears one session without touching others', async () => {
    const { manager, base } = make();
    await manager.assign(scope(1, 's1'), [{ category: 'name', value: 'Rahul' }]);
    await manager.assign(scope(2, 's2', 'claude'), [{ category: 'name', value: 'Meera' }]);

    await manager.clearSession(1, 's1');
    expect(await base.get('map:1:s1:chatgpt')).toBeUndefined();
    expect((await manager.summary()).map((s) => s.tabId)).toEqual([2]);
    expect(await manager.resolve(scope(2, 's2', 'claude'), ['[name_1]'])).toEqual({ '[name_1]': 'Meera' });
  });

  it('a new session in the same tab starts from [name_1] after the old one was cleared', async () => {
    const { manager } = make();
    await manager.assign(scope(1, 's1'), [{ category: 'name', value: 'Rahul' }]);
    await manager.clearSession(1, 's1');
    expect(await manager.assign(scope(1, 's2'), [{ category: 'name', value: 'Meera' }])).toEqual(['[name_1]']);
  });

  it('clears everything and reports how many sessions were cleared', async () => {
    const { manager, base } = make();
    await manager.assign(scope(1, 's1'), [{ category: 'name', value: 'Rahul' }]);
    await manager.assign(scope(2, 's2', 'claude'), [{ category: 'name', value: 'Meera' }]);
    expect(await manager.clearAll()).toBe(2);
    expect(await manager.summary()).toEqual([]);
    expect(await base.get('map:2:s2:claude')).toBeUndefined();
  });

  it('sweeps only mappings without a live session', async () => {
    const { manager } = make();
    await manager.assign(scope(1, 's1'), [{ category: 'name', value: 'Rahul' }]);
    await manager.assign(scope(2, 's2', 'claude'), [{ category: 'name', value: 'Meera' }]);
    await manager.assign(scope(3, 's3', 'gemini'), [{ category: 'name', value: 'Anita' }]);

    expect(await manager.sweep([{ tabId: 2, sessionId: 's2' }])).toBe(2);
    expect((await manager.summary()).map((s) => s.tabId)).toEqual([2]);
    expect(await manager.resolve(scope(1, 's1'), ['[name_1]'])).toEqual({});
  });
});