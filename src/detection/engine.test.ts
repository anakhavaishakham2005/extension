import { describe, expect, it } from 'vitest';
import { detectPii } from './engine';
import { mapSpan, normalizeText } from './normalize';
import { resolveOverlaps } from './merge';
import type { PiiCategory } from './types';

describe('detectPii basics', () => {
  it('returns nothing for empty or clean text', () => {
    expect(detectPii('')).toEqual([]);
    expect(detectPii('   ')).toEqual([]);
    expect(detectPii('The quick brown fox jumps over the lazy dog.')).toEqual([]);
  });

  it('reports spans that slice back to the value, sorted by position', () => {
    const text = 'Mail rahul@gmail.com or call +91 98765 43210 today';
    const found = detectPii(text);
    expect(found.map((d) => d.category)).toEqual(['email', 'phone']);
    for (const d of found) expect(text.slice(d.start, d.end)).toBe(d.value);
  });

  it('reports every occurrence of a repeated value', () => {
    expect(detectPii('a@b.com and a@b.com').filter((d) => d.category === 'email')).toHaveLength(2);
  });

  it('does not report common non-sensitive patterns', () => {
    const text = 'Released 2026-01-05, version 1.2.3, code 123456, ref 1234567890, total 99.99';
    expect(detectPii(text)).toEqual([]);
  });
});

describe('options', () => {
  const text = 'rahul@gmail.com 9876543210';

  it('detects only enabled categories', () => {
    const only = detectPii(text, { enabled: new Set<PiiCategory>(['email']) });
    expect(only.map((d) => d.category)).toEqual(['email']);
  });

  it('drops detections below the minimum confidence', () => {
    expect(detectPii(text, { minConfidence: 'high' }).map((d) => d.category)).toEqual(['email']);
    expect(detectPii(text).map((d) => d.category)).toEqual(['email', 'phone']);
  });
});

describe('overlaps', () => {
  it('prefers the more specific detection for the same span', () => {
    const found = detectPii('Aadhaar 9876 5432 1012');
    expect(found.map((d) => d.category)).toEqual(['aadhaar']);
  });

  it('does not report a phone number inside an email address', () => {
    expect(detectPii('rahul9876543210@gmail.com').map((d) => d.category)).toEqual(['email']);
  });

  it('keeps a non-overlapping set ordered by position', () => {
    const base = { category: 'email', detector: 'x', order: 0 } as const;
    const result = resolveOverlaps([
      { ...base, start: 10, end: 20, confidence: 'medium' },
      { ...base, start: 15, end: 30, confidence: 'high' },
      { ...base, start: 0, end: 5, confidence: 'low' },
    ]);
    expect(result.map((m) => [m.start, m.end])).toEqual([[0, 5], [15, 30]]);
  });
});

describe('unicode and formatting', () => {
  it('normalizes Devanagari, full-width digits and zero-width characters', () => {
    const devanagari = '\u096F\u096E\u096D\u096C\u096B\u096A\u0969\u0968\u0967\u0966';
    const fullWidth = '\uFF19\uFF18\uFF17\uFF16\uFF15\uFF14\uFF13\uFF12\uFF11\uFF10';
    for (const number of [devanagari, fullWidth, '98765\u200B43210']) {
      const text = `call ${number} now`;
      const found = detectPii(text);
      expect(found.map((d) => d.category)).toEqual(['phone']);
      expect(found[0]?.value).toBe(number);
    }
  });

  it('maps spans back correctly after emoji and normalization', () => {
    const text = '\u{1F600} mail \uFF52\uFF41\uFF48\uFF55\uFF4C@gmail.com';
    const [email] = detectPii(text);
    expect(email?.category).toBe('email');
    expect(text.slice(email?.start, email?.end)).toBe(email?.value);
  });

  it('keeps plain ASCII text untouched', () => {
    const norm = normalizeText('hello');
    expect(norm.text).toBe('hello');
    expect(mapSpan(norm, 1, 3)).toEqual([1, 3]);
  });
});

describe('large inputs', () => {
  it('scans very large text in reasonable time and still finds values in every part', () => {
    const filler = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(1800);
    const text = `first@example.com ${filler} middle@example.com ${filler} last@example.com`;
    expect(text.length).toBeGreaterThan(200_000);

    const started = Date.now();
    const found = detectPii(text).filter((d) => d.category === 'email');
    const elapsed = Date.now() - started;

    expect(found.map((d) => d.value)).toEqual(['first@example.com', 'middle@example.com', 'last@example.com']);
    expect(elapsed).toBeLessThan(5000);
  });
});