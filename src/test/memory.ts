import type { Platform } from '../shared/platform';
import type { DailyStore, KeyValueStore } from '../tracking/types';

export function createMemoryStore(): KeyValueStore {
  const data = new Map<string, unknown>();
  return {
    get: async (key) => data.get(key),
    set: async (key, value) => {
      data.set(key, structuredClone(value));
    },
    remove: async (key) => {
      data.delete(key);
    },
  };
}

export interface MemoryDaily extends DailyStore {
  get(date: string, platform: Platform): { activeMs: number; prompts: number; sessions: number };
}

export function createMemoryDaily(): MemoryDaily {
  const rows = new Map<string, { activeMs: number; prompts: number; sessions: number }>();
  const row = (date: string, platform: Platform) => {
    const key = `${date}|${platform}`;
    let value = rows.get(key);
    if (!value) {
      value = { activeMs: 0, prompts: 0, sessions: 0 };
      rows.set(key, value);
    }
    return value;
  };
  return {
    get: (date, platform) => ({ ...row(date, platform) }),
    addActiveMs: async (date, platform, ms) => {
      row(date, platform).activeMs += ms;
    },
    incrementPrompts: async (date, platform) => {
      row(date, platform).prompts += 1;
    },
    incrementSessions: async (date, platform) => {
      row(date, platform).sessions += 1;
    },
  };
}