import { describe, expect, it } from 'vitest';
import { detectPlatform } from './platform';

describe('detectPlatform', () => {
  it('detects supported platforms', () => {
    expect(detectPlatform('https://chatgpt.com/c/123')).toBe('chatgpt');
    expect(detectPlatform('https://chat.openai.com/')).toBe('chatgpt');
    expect(detectPlatform('https://claude.ai/chat/abc')).toBe('claude');
    expect(detectPlatform('https://gemini.google.com/app')).toBe('gemini');
  });

  it('rejects other sites, lookalike hosts, and non-https URLs', () => {
    expect(detectPlatform('https://example.com')).toBeNull();
    expect(detectPlatform('https://claude.ai.evil.com')).toBeNull();
    expect(detectPlatform('http://claude.ai')).toBeNull();
  });

  it('returns null for invalid URLs', () => {
    expect(detectPlatform('not a url')).toBeNull();
    expect(detectPlatform('')).toBeNull();
  });
});