import { describe, expect, it } from 'vitest';
import { mappingKey } from './normalize';

describe('mappingKey', () => {
  it('treats Indian phone numbers written differently as the same', () => {
    const keys = ['9876543210', '+91 98765 43210', '098765-43210', '91 9876543210'].map((v) => mappingKey('phone', v));
    expect(new Set(keys).size).toBe(1);
  });

  it('ignores case and spacing for names, emails and locations', () => {
    expect(mappingKey('name', 'Rahul  Menon')).toBe(mappingKey('name', 'rahul menon'));
    expect(mappingKey('email', 'Rahul@Gmail.com')).toBe(mappingKey('email', 'rahul@gmail.com'));
    expect(mappingKey('location', 'Kochi')).toBe(mappingKey('location', ' kochi '));
  });

  it('ignores spaces and hyphens in identifiers', () => {
    expect(mappingKey('aadhaar', '2341 2341 2346')).toBe(mappingKey('aadhaar', '234123412346'));
    expect(mappingKey('credit_card', '4111-1111-1111-1111')).toBe(mappingKey('credit_card', '4111 1111 1111 1111'));
  });

  it('compares secrets exactly', () => {
    expect(mappingKey('password', 'Hunter2!')).not.toBe(mappingKey('password', 'hunter2!'));
    expect(mappingKey('api_key', 'AbC-123')).not.toBe(mappingKey('api_key', 'abc123'));
  });
});