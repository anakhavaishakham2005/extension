import { describe, expect, it } from 'vitest';
import { BroadcastSchema, RequestSchema } from './messages';
import { DEFAULT_SETTINGS } from './settings';

describe('RequestSchema', () => {
  it('accepts valid requests', () => {
    expect(RequestSchema.safeParse({ type: 'PING' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'OPEN_DASHBOARD' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'SET_SETTINGS', settings: DEFAULT_SETTINGS }).success).toBe(true);
  });

  it('validates tracking and range requests', () => {
    expect(RequestSchema.safeParse({ type: 'TAB_HELLO', platform: 'claude' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'TAB_HELLO', platform: 'bing' }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'PROMPT_SUBMITTED', eventId: 'abc' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'PROMPT_SUBMITTED', eventId: '' }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'GET_RANGE', from: '2026-01-01', to: '2026-01-31' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'GET_RANGE', from: 'yesterday', to: '2026-01-31' }).success).toBe(false);
  });

  it('rejects unknown types and non-objects', () => {
    expect(RequestSchema.safeParse({ type: 'NOPE' }).success).toBe(false);
    expect(RequestSchema.safeParse('PING').success).toBe(false);
    expect(RequestSchema.safeParse(null).success).toBe(false);
  });

  it('rejects invalid settings payloads', () => {
    const bad = { type: 'SET_SETTINGS', settings: { enabledPlatforms: { chatgpt: 'yes' } } };
    expect(RequestSchema.safeParse(bad).success).toBe(false);
  });
});

describe('BroadcastSchema', () => {
  it('validates SETTINGS_UPDATED', () => {
    expect(BroadcastSchema.safeParse({ type: 'SETTINGS_UPDATED', settings: DEFAULT_SETTINGS }).success).toBe(true);
    expect(BroadcastSchema.safeParse({ type: 'PING' }).success).toBe(false);
  });
});