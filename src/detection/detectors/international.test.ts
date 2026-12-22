import { describe, expect, it } from 'vitest';
import { find, summary } from '../../test/detect';

describe('international identifiers', () => {
  it('detects US SSNs and rejects invalid areas', () => {
    expect(summary('SSN 123-45-6789', 'us_ssn')).toEqual(['123-45-6789 (high)']);
    expect(summary('social security number 123456789', 'us_ssn')).toEqual(['123456789 (high)']);
    expect(find('000-12-3456', 'us_ssn')).toEqual([]);
    expect(find('666-12-3456', 'us_ssn')).toEqual([]);
  });

  it('detects UK National Insurance numbers', () => {
    expect(summary('AB123456C', 'uk_nino')).toEqual(['AB123456C (high)']);
    expect(find('QQ123456C', 'uk_nino')).toEqual([]);
    expect(find('ab123456c', 'uk_nino')).toEqual([]);
  });

  it('detects Canadian SINs only with a valid checksum', () => {
    expect(summary('123-456-782', 'ca_sin')).toEqual(['123-456-782 (high)']);
    expect(find('123-456-789', 'ca_sin')).toEqual([]);
  });

  it('detects valid IBANs only', () => {
    expect(summary('IBAN GB82 WEST 1234 5698 7654 32', 'iban')).toEqual(['GB82 WEST 1234 5698 7654 32 (high)']);
    expect(summary('DE89 3704 0044 0532 0130 00', 'iban')).toEqual(['DE89 3704 0044 0532 0130 00 (high)']);
    expect(find('GB82 WEST 1234 5698 7654 33', 'iban')).toEqual([]);
  });

  it('detects SWIFT codes next to a cue, but not the word "swift"', () => {
    expect(summary('SWIFT code: DEUTDEFF', 'swift')).toEqual(['DEUTDEFF (high)']);
    expect(find('I like swift concurrency', 'swift')).toEqual([]);
  });

  it('detects passports and national IDs from other countries', () => {
    expect(summary('passport number: X1234567', 'intl_passport')).toEqual(['X1234567 (medium)']);
    expect(summary('tax ID: AB-123456789', 'national_id')).toEqual(['AB-123456789 (medium)']);
  });
});