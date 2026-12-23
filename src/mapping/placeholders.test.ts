import { describe, expect, it } from 'vitest';
import { PLACEHOLDER_PATTERN, formatPlaceholder, isPlaceholder, placeholderPrefix } from './placeholders';

describe('placeholders', () => {
  it('uses the category as the prefix, with a few shorter names', () => {
    expect(placeholderPrefix('name')).toBe('name');
    expect(placeholderPrefix('email')).toBe('email');
    expect(placeholderPrefix('intl_phone')).toBe('phone');
    expect(placeholderPrefix('credit_card')).toBe('card');
    expect(placeholderPrefix('aadhaar')).toBe('aadhaar');
  });

  it('formats numbered placeholders', () => {
    expect(formatPlaceholder('name', 1)).toBe('[name_1]');
    expect(formatPlaceholder('card', 12)).toBe('[card_12]');
  });

  it('recognizes placeholders in text and ignores look-alikes', () => {
    const found = [...'Hi [name_1], mail [email_2] or [bank_account_10]; [Name_1] [x] [name_] [1_name]'.matchAll(PLACEHOLDER_PATTERN)].map(
      (m) => m[0],
    );
    expect(found).toEqual(['[name_1]', '[email_2]', '[bank_account_10]']);
    expect(isPlaceholder('[name_1]')).toBe(true);
    expect(isPlaceholder('name_1')).toBe(false);
  });
});