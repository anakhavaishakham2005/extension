import { describe, expect, it } from 'vitest';
import { buildTodaySnapshot, formatDuration } from './stats';

describe('buildTodaySnapshot', () => {
  it('fills missing platforms with zeros', () => {
    const snapshot = buildTodaySnapshot(
      '2026-01-05',
      [{ key: '2026-01-05|claude', date: '2026-01-05', platform: 'claude', activeMs: 5000, prompts: 2, sessions: 1 }],
      'claude',
    );
    expect(snapshot.platforms.claude).toEqual({ activeMs: 5000, prompts: 2, sessions: 1 });
    expect(snapshot.platforms.chatgpt).toEqual({ activeMs: 0, prompts: 0, sessions: 0 });
    expect(snapshot.activePlatform).toBe('claude');
  });
});

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(59_000)).toBe('59s');
    expect(formatDuration(61_000)).toBe('1m 1s');
    expect(formatDuration(3_661_000)).toBe('1h 1m');
  });
});