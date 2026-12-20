import type { Platform } from './platform';

export interface PlatformStats {
  activeMs: number;
  prompts: number;
  sessions: number;
}

export interface DailyRecord extends PlatformStats {
  key: string; // `${date}|${platform}`
  date: string; // local date, YYYY-MM-DD
  platform: Platform;
}

export interface TodaySnapshot {
  date: string;
  platforms: Record<Platform, PlatformStats>;
  activePlatform: Platform | null;
}

function empty(): PlatformStats {
  return { activeMs: 0, prompts: 0, sessions: 0 };
}

export function buildTodaySnapshot(
  date: string,
  records: readonly DailyRecord[],
  activePlatform: Platform | null,
): TodaySnapshot {
  const platforms: Record<Platform, PlatformStats> = {
    chatgpt: empty(),
    claude: empty(),
    gemini: empty(),
  };
  for (const record of records) {
    platforms[record.platform] = {
      activeMs: record.activeMs,
      prompts: record.prompts,
      sessions: record.sessions,
    };
  }
  return { date, platforms, activePlatform };
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}