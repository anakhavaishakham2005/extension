import { describe, expect, it } from 'vitest';
import {
  addDays,
  buildMonthGrid,
  dailySeries,
  dateRange,
  dateSpanDays,
  heatLevel,
  monthBounds,
  parseDateKey,
  summarize,
  weekStart,
} from './aggregate';
import type { DailyRecord } from './stats';

const rec = (date: string, platform: DailyRecord['platform'], activeMs: number, prompts = 0, sessions = 0): DailyRecord => ({
  key: `${date}|${platform}`,
  date,
  platform,
  activeMs,
  prompts,
  sessions,
});

describe('date helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('builds inclusive ranges and spans', () => {
    expect(dateRange('2026-01-30', '2026-02-02')).toEqual(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02']);
    expect(dateSpanDays('2026-01-01', '2026-01-31')).toBe(31);
  });

  it('finds the Monday of a week', () => {
    expect(weekStart('2026-01-05')).toBe('2026-01-05');
    expect(weekStart('2026-01-11')).toBe('2026-01-05');
  });

  it('computes month bounds including leap years', () => {
    expect(monthBounds(2024, 1)).toEqual({ from: '2024-02-01', to: '2024-02-29' });
  });

  it('rejects malformed date keys', () => {
    expect(() => parseDateKey('2026-1-5')).toThrow();
  });
});

describe('aggregation', () => {
  it('summarizes totals and per-platform stats', () => {
    const summary = summarize([rec('2026-01-05', 'claude', 60_000, 2, 1), rec('2026-01-06', 'gemini', 30_000, 1, 1)]);
    expect(summary.total).toEqual({ activeMs: 90_000, prompts: 3, sessions: 2 });
    expect(summary.byPlatform.claude.activeMs).toBe(60_000);
    expect(summary.byPlatform.chatgpt.activeMs).toBe(0);
  });

  it('fills missing days with zeros and converts to minutes', () => {
    const series = dailySeries([rec('2026-01-06', 'claude', 90_000, 2, 1)], '2026-01-05', '2026-01-07');
    expect(series.map((p) => p.date)).toEqual(['2026-01-05', '2026-01-06', '2026-01-07']);
    expect(series[0]).toMatchObject({ totalMinutes: 0, prompts: 0 });
    expect(series[1]).toMatchObject({ claude: 1.5, totalMinutes: 1.5, prompts: 2 });
  });

  it('maps usage to heat levels', () => {
    expect(heatLevel(0, 100)).toBe(0);
    expect(heatLevel(10, 100)).toBe(1);
    expect(heatLevel(50, 100)).toBe(2);
    expect(heatLevel(75, 100)).toBe(3);
    expect(heatLevel(100, 100)).toBe(4);
    expect(heatLevel(10, 0)).toBe(0);
  });

  it('builds a Monday-first month grid with padding', () => {
    const weeks = buildMonthGrid(2026, 0); // January 2026 starts on a Thursday
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.slice(0, 4)).toEqual([null, null, null, '2026-01-01']);
    expect(weeks.flat().filter((d) => d !== null)).toHaveLength(31);
  });
});