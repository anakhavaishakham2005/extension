import { describe, expect, it } from 'vitest';
import {
  countDigits,
  gstinChecksumValid,
  ibanValid,
  luhnValid,
  verhoeffCheckDigit,
  verhoeffValid,
} from './validators';

describe('luhnValid', () => {
  it('accepts valid card numbers and rejects altered ones', () => {
    expect(luhnValid('4111111111111111')).toBe(true);
    expect(luhnValid('378282246310005')).toBe(true);
    expect(luhnValid('4111111111111112')).toBe(false);
    expect(luhnValid('41111111x1111111')).toBe(false);
  });
});

describe('verhoeffValid', () => {
  it('validates the known example and detects single-digit errors', () => {
    expect(verhoeffValid('2363')).toBe(true);
    expect(verhoeffValid('2364')).toBe(false);
  });

  it('validates a generated 12-digit number', () => {
    const payload = '23412341234';
    const full = payload + verhoeffCheckDigit(payload);
    expect(full).toBe('234123412346');
    expect(verhoeffValid(full)).toBe(true);
    expect(verhoeffValid('234123412345')).toBe(false);
  });
});

describe('gstinChecksumValid', () => {
  it('validates the checksum character', () => {
    expect(gstinChecksumValid('27AAPFU0939F1ZV')).toBe(true);
    expect(gstinChecksumValid('27AAPFU0939F1ZA')).toBe(false);
    expect(gstinChecksumValid('27AAPFU0939F1Z')).toBe(false);
  });
});

describe('ibanValid', () => {
  it('validates length and mod-97', () => {
    expect(ibanValid('GB82WEST12345698765432')).toBe(true);
    expect(ibanValid('DE89370400440532013000')).toBe(true);
    expect(ibanValid('GB82WEST12345698765433')).toBe(false);
    expect(ibanValid('GB82WEST1234569876543')).toBe(false);
  });
});

describe('countDigits', () => {
  it('counts only digits', () => {
    expect(countDigits('ab-12 34')).toBe(4);
  });
});