import { describe, expect, it } from 'vitest';
import { redactForDisplay } from './redact';

describe('redactForDisplay', () => {
  it('shows only the last four characters of card numbers and IDs', () => {
    expect(redactForDisplay('4111 1111 1111 1111', 'credit_card')).toBe('\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 1111');
    expect(redactForDisplay('2341 2341 2346', 'aadhaar')).toBe('\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 2346');
  });

  it('hides CVVs, passwords, OTPs and private keys completely', () => {
    for (const category of ['cvv', 'password', 'otp'] as const) {
      expect(redactForDisplay('123456', category)).toBe('\u2022'.repeat(8));
    }
    expect(redactForDisplay('-----BEGIN PRIVATE KEY-----', 'private_key')).not.toContain('BEGIN');
  });

  it('does not reveal most of an API key', () => {
    const shown = redactForDisplay('sk-ant-abcdefghijklmnop1234', 'api_key');
    expect(shown.endsWith('1234')).toBe(true);
    expect(shown).not.toContain('abcdefgh');
  });

  it('leaves ordinary contact details readable', () => {
    expect(redactForDisplay('rahul@gmail.com', 'email')).toBe('rahul@gmail.com');
  });
});