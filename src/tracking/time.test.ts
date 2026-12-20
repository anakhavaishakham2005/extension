import { describe, expect, it } from 'vitest';
import { creditableMs, localDateKey, splitByLocalDay } from './time';

const at = (h: number, m: number, s: number, day = 5): number => new Date(2026, 0, day, h, m, s).getTime();

describe('time helpers', () => {
  it('formats local date keys with padding', () => {
    expect(localDateKey(at(10, 0, 0))).toBe('2026-01-05');
  });

  it('keeps a same-day range in one part', () => {
    expect(splitByLocalDay(at(10, 0, 0), at(10, 1, 0))).toEqual([{ date: '2026-01-05', ms: 60_000 }]);
  });

  it('splits a range at local midnight', () => {
    expect(splitByLocalDay(at(23, 59, 30), at(0, 1, 0, 6))).toEqual([
      { date: '2026-01-05', ms: 30_000 },
      { date: '2026-01-06', ms: 60_000 },
    ]);
  });

  it('returns nothing for an empty or reversed range', () => {
    expect(splitByLocalDay(1000, 1000)).toEqual([]);
    expect(splitByLocalDay(2000, 1000)).toEqual([]);
  });

  it('credits normal gaps but not negative or suspended gaps', () => {
    expect(creditableMs(0, 60_000, 150_000)).toBe(60_000);
    expect(creditableMs(60_000, 0, 150_000)).toBe(0);
    expect(creditableMs(0, 3_600_000, 150_000)).toBe(0);
  });
});