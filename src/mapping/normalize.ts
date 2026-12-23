import type { PiiCategory } from '../detection/types';

/** Secrets are compared exactly: "Hunter2!" and "hunter2!" are different passwords. */
const EXACT_CATEGORIES = new Set<PiiCategory>([
  'password',
  'otp',
  'cvv',
  'api_key',
  'access_token',
  'private_key',
  'recovery_code',
  'session_id',
]);

/**
 * The comparison key for a value, so that the same thing written differently gets the same
 * placeholder ("+91 98765 43210" and "9876543210", "Rahul  Menon" and "rahul menon").
 */
export function mappingKey(category: PiiCategory, value: string): string {
  if (EXACT_CATEGORIES.has(category)) return value.trim();
  const folded = value.normalize('NFKC').trim().toLowerCase();
  switch (category) {
    case 'phone': {
      const digits = folded.replace(/\D/g, '');
      return digits.length > 10 ? digits.slice(-10) : digits; // ignore +91 / 0 prefixes
    }
    case 'intl_phone':
      return folded.replace(/\D/g, '');
    case 'name':
    case 'location':
    case 'address':
      return folded.replace(/\s+/g, ' ');
    case 'email':
      return folded;
    default:
      return folded.replace(/[\s-]/g, ''); // identifiers and numbers: ignore spaces and hyphens
  }
}