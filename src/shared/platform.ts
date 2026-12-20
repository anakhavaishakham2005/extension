import { z } from 'zod';

export const PlatformSchema = z.enum(['chatgpt', 'claude', 'gemini']);
export type Platform = z.infer<typeof PlatformSchema>;

export const PLATFORMS: readonly Platform[] = PlatformSchema.options;

export const PLATFORM_LABELS: Record<Platform, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
};

const HOST_TO_PLATFORM: Readonly<Record<string, Platform>> = {
  'chatgpt.com': 'chatgpt',
  'chat.openai.com': 'chatgpt',
  'claude.ai': 'claude',
  'gemini.google.com': 'gemini',
};

/** Returns the AI platform for a URL, or null if the URL is not a supported platform. */
export function detectPlatform(url: string): Platform | null {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:') return null;
    return HOST_TO_PLATFORM[hostname] ?? null;
  } catch {
    return null;
  }
}