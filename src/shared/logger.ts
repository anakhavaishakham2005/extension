export type DebugMeta = Readonly<Record<string, number | boolean | string>>;

// Switch off before release (Phase 14).
const DEBUG_ENABLED = true;

/**
 * Debug logging. `event` must be a static code and `meta` may contain only
 * counts, flags or short codes. Never pass user text, prompts, or PII.
 */
export function debug(event: string, meta: DebugMeta = {}): void {
  if (!DEBUG_ENABLED) return;
  // eslint-disable-next-line no-console
  console.debug('[AIPG]', event, meta);
}