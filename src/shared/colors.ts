import type { Platform } from './platform';

export const PLATFORM_COLORS: Record<Platform, string> = {
  chatgpt: '#10a37f',
  claude: '#d97757',
  gemini: '#4285f4',
};

export const HEAT_COLORS = ['#f3f4f6', '#c7d2fe', '#a5b4fc', '#6366f1', '#4338ca'] as const;