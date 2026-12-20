import { z } from 'zod';
import { SettingsSchema, type Settings } from './settings';

export const RequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('PING') }),
  z.object({ type: z.literal('OPEN_DASHBOARD') }),
  z.object({ type: z.literal('GET_SETTINGS') }),
  z.object({ type: z.literal('SET_SETTINGS'), settings: SettingsSchema }),
]);

export type AppRequest = z.infer<typeof RequestSchema>;
export type RequestType = AppRequest['type'];

export interface ResponseMap {
  PING: { version: string; timestamp: number };
  OPEN_DASHBOARD: { tabId: number | null };
  GET_SETTINGS: Settings;
  SET_SETTINGS: Settings;
}

export type Reply<T extends RequestType> =
  | { ok: true; data: ResponseMap[T] }
  | { ok: false; error: string };

export const BroadcastSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SETTINGS_UPDATED'), settings: SettingsSchema }),
]);

export type Broadcast = z.infer<typeof BroadcastSchema>;