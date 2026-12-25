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

  it('validates model requests', () => {
    expect(RequestSchema.safeParse({ type: 'MODEL_STATUS' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'MODEL_LOAD' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'MODEL_UNLOAD' }).success).toBe(true);
    const detect = { type: 'NER_DETECT', text: 'Hi Rahul', requestKey: 'prompt', requestId: 3 };
    expect(RequestSchema.safeParse(detect).success).toBe(true);
    expect(RequestSchema.safeParse({ ...detect, requestKey: '' }).success).toBe(false);
    expect(RequestSchema.safeParse({ ...detect, requestKey: 'k'.repeat(49) }).success).toBe(false);
    expect(RequestSchema.safeParse({ ...detect, requestId: -1 }).success).toBe(false);
    expect(RequestSchema.safeParse({ ...detect, text: 'x'.repeat(100_001) }).success).toBe(false);
  });

  it('validates mapping requests', () => {
    const item = { category: 'name', value: 'Rahul' };
    expect(RequestSchema.safeParse({ type: 'MAP_PREVIEW', items: [item] }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'MAP_PREVIEW', items: [] }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'MAP_ASSIGN', items: [item] }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'MAP_ASSIGN', items: [] }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'MAP_ASSIGN', items: [{ category: 'nope', value: 'x' }] }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'MAP_ASSIGN', items: [{ category: 'name', value: '' }] }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'MAP_ASSIGN', items: Array(201).fill(item) }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'MAP_RESOLVE', placeholders: ['[name_1]'] }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'MAP_RESOLVE', placeholders: [] }).success).toBe(false);
    expect(RequestSchema.safeParse({ type: 'MAP_SUMMARY' }).success).toBe(true);
    expect(RequestSchema.safeParse({ type: 'MAP_CLEAR' }).success).toBe(true);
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