import type { PiiCategory } from './types';

/** Shown as dots only; no part of the value is displayed. */
const FULLY_HIDDEN = new Set<PiiCategory>(['cvv', 'password', 'otp', 'private_key', 'recovery_code']);

/** Shown with only the last 4 characters visible. */
const LAST_FOUR = new Set<PiiCategory>([
  'credit_card', 'bank_account', 'aadhaar', 'pan', 'voter_id', 'passport', 'driving_licence', 'ration_card',
  'uan', 'esic', 'abha', 'upi_ref', 'loan_account', 'demat', 'trading_account', 'insurance_policy',
  'health_insurance', 'customer_id', 'us_ssn', 'uk_nino', 'ca_sin', 'iban', 'intl_passport', 'national_id',
  'api_key', 'access_token', 'session_id',
]);

const DOT = '\u2022';

function keepLast(value: string, keep: number): string {
  const chars = [...value];
  let visible = 0;
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const ch = chars[i] ?? '';
    if (!/[A-Za-z0-9]/.test(ch)) continue;
    if (visible < keep) visible += 1;
    else chars[i] = DOT;
  }
  return chars.join('');
}

/**
 * A safe-to-display version of a detected value: high-risk values (card numbers, CVVs,
 * passwords, tokens, ...) are partly or fully hidden. Other values are shown as they are.
 */
export function redactForDisplay(value: string, category: PiiCategory): string {
  if (category === 'private_key') return `${DOT.repeat(8)} (private key)`;
  if (FULLY_HIDDEN.has(category)) return DOT.repeat(8);
  if (LAST_FOUR.has(category)) return keepLast(value, 4);
  return value;
}