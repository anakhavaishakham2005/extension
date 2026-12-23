import type { PiiCategory } from '../detection/types';

/** Placeholder names that differ from the category id. Phone numbers share one counter. */
const PREFIX_OVERRIDES: Partial<Record<PiiCategory, string>> = {
  intl_phone: 'phone',
  credit_card: 'card',
};

export function placeholderPrefix(category: PiiCategory): string {
  return PREFIX_OVERRIDES[category] ?? category;
}

export function formatPlaceholder(prefix: string, number: number): string {
  return `[${prefix}_${number}]`;
}

/** Matches placeholders such as [name_1] or [credit_card_2]. */
export const PLACEHOLDER_PATTERN = /\[([a-z][a-z_]*)_(\d+)\]/g;

export function isPlaceholder(text: string): boolean {
  return /^\[[a-z][a-z_]*_\d+\]$/.test(text);
}