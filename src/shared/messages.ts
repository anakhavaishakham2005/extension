import { z } from 'zod';
import { MAX_MASK_ITEMS_PER_REQUEST, MaskItemSchema, type MappingSummary } from './mapping';
import type { ModelStatus, NerResult } from './ml';
import { PlatformSchema } from './platform';
import { SettingsSchema, type Settings } from './settings';
import type { DailyRecord, TodaySnapshot } from './stats';

const DateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const RequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('PING') }),
  z.object({ type: z.literal('OPEN_DASHBOARD') }),
  z.object({ type: z.literal('GET_SETTINGS') }),
  z.object({ type: z.literal('SET_SETTINGS'), settings: SettingsSchema }),
  z.object({ type: z.literal('GET_TODAY') }),
  z.object({ type: z.literal('GET_RANGE'), from: DateKeySchema, to: DateKeySchema }),
  z.object({ type: z.literal('TAB_HELLO'), platform: PlatformSchema }),
  z.object({ type: z.literal('PROMPT_SUBMITTED'), eventId: z.string().min(1).max(64) }),
  z.object({ type: z.literal('MODEL_STATUS') }),
  z.object({ type: z.literal('MODEL_LOAD') }),
  z.object({ type: z.literal('MODEL_UNLOAD') }),
  z.object({
    type: z.literal('NER_DETECT'),
    text: z.string().max(100_000),
    requestKey: z.string().min(1).max(48),
    requestId: z.number().int().min(0),
  }),
  z.object({ type: z.literal('MAP_PREVIEW'), items: z.array(MaskItemSchema).min(1).max(MAX_MASK_ITEMS_PER_REQUEST) }),
  z.object({ type: z.literal('MAP_ASSIGN'), items: z.array(MaskItemSchema).min(1).max(MAX_MASK_ITEMS_PER_REQUEST) }),
  z.object({
    type: z.literal('MAP_RESOLVE'),
    placeholders: z.array(z.string().max(80)).min(1).max(MAX_MASK_ITEMS_PER_REQUEST),
  }),
  z.object({ type: z.literal('MAP_SUMMARY') }),
  z.object({ type: z.literal('MAP_CLEAR') }),
]);

export type AppRequest = z.infer<typeof RequestSchema>;
export type RequestType = AppRequest['type'];

export interface ResponseMap {
  PING: { version: string; timestamp: number };
  OPEN_DASHBOARD: { tabId: number | null };
  GET_SETTINGS: Settings;
  SET_SETTINGS: Settings;
  GET_TODAY: TodaySnapshot;
  GET_RANGE: { records: DailyRecord[] };
  TAB_HELLO: { sessionId: string | null };
  PROMPT_SUBMITTED: { counted: boolean };
  MODEL_STATUS: ModelStatus;
  MODEL_LOAD: ModelStatus;
  MODEL_UNLOAD: ModelStatus;
  NER_DETECT: NerResult;
  MAP_PREVIEW: { placeholders: Array<string | null> };
  MAP_ASSIGN: { placeholders: Array<string | null> };
  MAP_RESOLVE: { values: Record<string, string> };
  MAP_SUMMARY: { sessions: MappingSummary[] };
  MAP_CLEAR: { cleared: number };
}

export type Reply<T extends RequestType> =
  | { ok: true; data: ResponseMap[T] }
  | { ok: false; error: string };

export const BroadcastSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SETTINGS_UPDATED'), settings: SettingsSchema }),
]);

export type Broadcast = z.infer<typeof BroadcastSchema>;