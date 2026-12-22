import type { Confidence, DetectorDef } from '../types';
import { digitsOnly, luhnValid } from '../validators';
import { cueDetector, hasCueNear, minDigits, patternDetector } from './util';

function hasCardPrefix(digits: string): boolean {
  const n = digits.length;
  if (/^4/.test(digits)) return n === 13 || n === 16 || n === 19;
  if (/^(?:5[1-5]|2(?:2[2-9]|[3-6]\d|7[01])|2720)/.test(digits)) return n === 16;
  if (/^3[47]/.test(digits)) return n === 15;
  if (/^(?:6011|65|64[4-9])/.test(digits)) return n >= 16 && n <= 19;
  if (/^(?:60|81|82|508)/.test(digits)) return n === 16; // RuPay
  if (/^(?:30[0-5]|36|38|39)/.test(digits)) return n >= 14 && n <= 19;
  if (/^35(?:2[89]|[3-8])/.test(digits)) return n >= 16 && n <= 19;
  return false;
}

const CARD_CUE = /\b(?:card|credit|debit|visa|master\s?card|amex|rupay|cc)\b/i;

const creditCard = patternDetector({
  id: 'credit_card',
  category: 'credit_card',
  pattern: '(?<!\\d[ -]?)\\d(?:[ -]?\\d){12,18}(?![ -]?\\d)',
  accept: (value, { text, start, end }): Confidence | null => {
    const digits = digitsOnly(value);
    if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) return null;
    const cue = hasCueNear(text, start, end, CARD_CUE, 40, 15);
    const network = hasCardPrefix(digits);
    if (network) return cue || /[ -]/.test(value) ? 'high' : 'medium';
    return cue ? 'medium' : null;
  },
});

const cvv = cueDetector({
  id: 'cvv',
  category: 'cvv',
  cue: '\\b(?:cvv2?|cvc2?|csc|cvn|card\\s+verification\\s+(?:value|code|number))\\b',
  gap: '[^\\d\\n]{0,15}?',
  value: '\\d{3,4}(?!\\d)',
});

const bankAccount = cueDetector({
  id: 'bank_account',
  category: 'bank_account',
  cue: '\\b(?:bank\\s+account|account|a/c|acct)\\b(?:\\s*(?:no\\b\\.?|number\\b|num\\b|#))?',
  gap: '[^\\d\\n]{0,15}?',
  value: '\\d(?:[ -]?\\d){8,17}(?![ -]?\\d)',
});

const ifsc = patternDetector({
  id: 'ifsc',
  category: 'ifsc',
  pattern: '(?<![A-Za-z0-9])[A-Za-z]{4}0[A-Za-z0-9]{6}(?![A-Za-z0-9])',
  accept: (value, { text, start }) => {
    if (value === value.toUpperCase()) return 'high';
    return hasCueNear(text, start, start, /\bifsc\b/i) ? 'medium' : null;
  },
});

const UPI_HANDLES = new Set([
  'okaxis', 'oksbi', 'okhdfcbank', 'okicici', 'ybl', 'ibl', 'axl', 'paytm', 'apl', 'upi', 'sbi', 'icici',
  'hdfcbank', 'axisbank', 'pnb', 'boi', 'cnrb', 'idfcbank', 'kotak', 'fbl', 'federal', 'aubank', 'yesbank',
  'rbl', 'indus', 'ikwik', 'freecharge', 'airtel', 'jio', 'slice', 'ippb', 'pingpay', 'waaxis', 'wahdfcbank',
  'wasbi', 'waicici', 'jupiteraxis', 'fam', 'ezetap', 'postbank', 'dbs', 'hsbc', 'sc', 'uco', 'unionbank',
]);

const upiId = patternDetector({
  id: 'upi_id',
  category: 'upi_id',
  pattern: '(?<![\\w.%+-])[\\w.-]{2,64}@[A-Za-z][A-Za-z0-9]{1,30}(?![\\w-]|\\.[A-Za-z0-9])',
  accept: (value, { text, start }) => {
    const handle = value.split('@')[1]?.toLowerCase() ?? '';
    if (UPI_HANDLES.has(handle)) return 'high';
    return hasCueNear(text, start, start, /\b(?:upi|vpa|gpay|phonepe|paytm|bhim|pay\s+to|send\s+to)\b/i)
      ? 'medium'
      : null;
  },
});

const upiRef = cueDetector({
  id: 'upi_ref',
  category: 'upi_ref',
  cue: '\\b(?:upi\\s*)?(?:ref(?:erence)?|rrn|utr|txn|transaction)\\s*(?:no\\b\\.?|number\\b|num\\b|id\\b|#)?',
  value: '(?<!\\d)\\d{12}(?!\\d)',
});

const customerId = cueDetector({
  id: 'customer_id',
  category: 'customer_id',
  cue: '\\b(?:customer|cust|cif)\\s*(?:id|no\\b\\.?|number\\b|num\\b|code)',
  value: '[A-Za-z0-9-]{5,20}',
  accept: (value) => {
    const digits = digitsOnly(value).length;
    if (digits >= 5) return 'high';
    return digits >= 3 ? 'medium' : null;
  },
});

const loanAccount = cueDetector({
  id: 'loan_account',
  category: 'loan_account',
  cue: '\\bloan\\s*(?:account\\s*|acct\\s*|a/c\\s*)?(?:no\\b\\.?|number\\b|num\\b|id\\b)',
  value: '[A-Za-z0-9/-]{6,24}',
  accept: minDigits(5),
});

const dematId = patternDetector({
  id: 'demat_id',
  category: 'demat',
  pattern: '(?<![A-Za-z0-9])IN\\d{14}(?!\\d)',
  flags: 'i',
});

const dematCue = cueDetector({
  id: 'demat_cue',
  category: 'demat',
  cue: '\\b(?:demat|bo\\s*id|beneficiary\\s*(?:owner\\s*)?id|cdsl|nsdl|dp\\s*id|dp\\s*client\\s*id)\\b',
  gap: '[^\\d\\n]{0,25}?',
  value: '\\d{4}[ -]?\\d{4}[ -]?\\d{4}[ -]?\\d{4}(?!\\d)',
});

const tradingAccount = cueDetector({
  id: 'trading_account',
  category: 'trading_account',
  cue: '\\b(?:trading\\s*(?:account|a/c|acct)\\s*(?:id|no\\b\\.?|number\\b)?|(?:client|ucc)\\s*(?:code|id)|zerodha\\s*id)',
  value: '[A-Za-z0-9]{5,14}',
  accept: minDigits(3, 'medium'),
});

const insurancePolicy = cueDetector({
  id: 'insurance_policy',
  category: 'insurance_policy',
  cue: '\\bpolic(?:y|ies)\\s*(?:no\\b\\.?|number\\b|num\\b|id\\b|#)',
  value: '[A-Za-z0-9/-]{6,25}',
  accept: minDigits(5),
});

const folio = cueDetector({
  id: 'folio',
  category: 'folio',
  cue: '\\bfolio\\s*(?:no\\b\\.?|number\\b|num\\b|#)?',
  value: '\\d{6,14}(?:\\s?/\\s?\\d{1,3})?',
});

/** Specific identifiers come before the generic "account" cue so they win ties. */
export const financialDetectors: DetectorDef[] = [
  creditCard,
  cvv,
  dematId,
  dematCue,
  loanAccount,
  tradingAccount,
  insurancePolicy,
  folio,
  customerId,
  upiRef,
  upiId,
  ifsc,
  bankAccount,
];