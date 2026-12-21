import { localDateKey } from '../tracking/time';
import { PLATFORMS, type Platform } from './platform';
import type { DailyRecord, PlatformStats } from './stats';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Parses YYYY-MM-DD as a local date at noon (safe around DST). */
export function parseDateKey(key: string): Date {
  const match = DATE_RE.exec(key);
  if (!match) throw new Error('Invalid date key');
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return localDateKey(d.getTime());
}

export function dateSpanDays(from: string, to: string): number {
  return Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / DAY_MS) + 1;
}

export function dateRange(from: string, to: string): string[] {
  const days: string[] = [];
  let cursor = from;
  while (cursor <= to && days.length < 1000) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

/** Monday of the week containing the date. */
export function weekStart(key: string): string {
  const offset = (parseDateKey(key).getDay() + 6) % 7;
  return addDays(key, -offset);
}

export function monthBounds(year: number, month0: number): { from: string; to: string } {
  return {
    from: localDateKey(new Date(year, month0, 1, 12).getTime()),
    to: localDateKey(new Date(year, month0 + 1, 0, 12).getTime()),
  };
}

export function toMinutes(ms: number): number {
  return Math.round(ms / 6000) / 10;
}

function emptyStats(): PlatformStats {
  return { activeMs: 0, prompts: 0, sessions: 0 };
}

function addStats(a: PlatformStats, b: PlatformStats): PlatformStats {
  return {
    activeMs: a.activeMs + b.activeMs,
    prompts: a.prompts + b.prompts,
    sessions: a.sessions + b.sessions,
  };
}

export interface Summary {
  total: PlatformStats;
  byPlatform: Record<Platform, PlatformStats>;
}

export function summarize(records: readonly DailyRecord[]): Summary {
  const byPlatform: Record<Platform, PlatformStats> = {
    chatgpt: emptyStats(),
    claude: emptyStats(),
    gemini: emptyStats(),
  };
  let total = emptyStats();
  for (const record of records) {
    byPlatform[record.platform] = addStats(byPlatform[record.platform], record);
    total = addStats(total, record);
  }
  return { total, byPlatform };
}

export function summarizeByDate(records: readonly DailyRecord[]): Map<string, Summary> {
  const groups = new Map<string, DailyRecord[]>();
  for (const record of records) {
    const group = groups.get(record.date);
    if (group) group.push(record);
    else groups.set(record.date, [record]);
  }
  return new Map([...groups].map(([date, group]) => [date, summarize(group)]));
}

export interface DayPoint {
  date: string;
  label: string;
  chatgpt: number;
  claude: number;
  gemini: number;
  totalMinutes: number;
  totalMs: number;
  prompts: number;
  sessions: number;
}

/** One point per day in [from, to], with zeros for days without usage. Platform values are minutes. */
export function dailySeries(records: readonly DailyRecord[], from: string, to: string): DayPoint[] {
  const byDate = summarizeByDate(records);
  return dateRange(from, to).map((date) => {
    const summary = byDate.get(date);
    const ms = (platform: Platform): number => summary?.byPlatform[platform].activeMs ?? 0;
    return {
      date,
      label: date.slice(5),
      chatgpt: toMinutes(ms('chatgpt')),
      claude: toMinutes(ms('claude')),
      gemini: toMinutes(ms('gemini')),
      totalMinutes: toMinutes(summary?.total.activeMs ?? 0),
      totalMs: summary?.total.activeMs ?? 0,
      prompts: summary?.total.prompts ?? 0,
      sessions: summary?.total.sessions ?? 0,
    };
  });
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(ms: number, maxMs: number): HeatLevel {
  if (ms <= 0 || maxMs <= 0) return 0;
  const ratio = ms / maxMs;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

/** Weeks (Monday first) of date keys; null for padding cells outside the month. */
export function buildMonthGrid(year: number, month0: number): Array<Array<string | null>> {
  const leading = (new Date(year, month0, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(localDateKey(new Date(year, month0, day, 12).getTime()));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<string | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export { PLATFORMS };