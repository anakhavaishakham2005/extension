import { z } from 'zod';
import { PII_CATEGORIES, type PiiCategory } from '../detection/types';
import { PlatformSchema, type Platform } from './platform';

/** One detected value that should be replaced by a placeholder. */
export const MaskItemSchema = z.object({
  category: z.enum(PII_CATEGORIES as [PiiCategory, ...PiiCategory[]]),
  value: z.string().min(1).max(20_000),
});
export type MaskItem = z.infer<typeof MaskItemSchema>;

/** Limits that keep temporary storage small and safe. */
export const MAX_MASK_ITEMS_PER_REQUEST = 200;
export const MAX_ENTRIES_PER_SESSION = 500;
export const MAX_VALUE_LENGTH = 20_000;

/** What the privacy page may show about a mapping: counts only, never values. */
export interface MappingSummary {
  tabId: number;
  sessionId: string;
  platform: Platform;
  createdAt: number;
  entries: number;
}

export const MappingSummarySchema = z.object({
  tabId: z.number(),
  sessionId: z.string(),
  platform: PlatformSchema,
  createdAt: z.number(),
  entries: z.number(),
});