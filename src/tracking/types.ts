import { z } from 'zod';
import { PlatformSchema, type Platform } from '../shared/platform';

export const TabSessionSchema = z.object({
  sessionId: z.string(),
  platform: PlatformSchema,
  startedAt: z.number(),
});
export type TabSession = z.infer<typeof TabSessionSchema>;

export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface DailyStore {
  addActiveMs(date: string, platform: Platform, ms: number): Promise<void>;
  incrementPrompts(date: string, platform: Platform): Promise<void>;
  incrementSessions(date: string, platform: Platform): Promise<void>;
}