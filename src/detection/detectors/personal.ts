import type { Confidence, DetectorDef, RawMatch } from '../types';
import { cueDetector, hasCueNear, patternDetector } from './util';

// ---- email ----

const email = patternDetector({
  id: 'email',
  category: 'email',
  pattern:
    '(?<![\\p{L}\\p{N}._%+-])[\\p{L}\\p{N}._%+-]+@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.\\p{L}{2,24}(?![\\p{L}\\p{N}-])',
  flags: 'iu',
  accept: (value) => {
    const [local = ''] = value.split('@');
    if (local.length > 64 || value.length > 254 || value.includes('..') || local.startsWith('.') || local.endsWith('.')) {
      return null;
    }
    return 'high';
  },
});

// ---- phone ----

const PHONE_CUE = /\b(?:phone|mobile|mob|contact|call|whatsapp|cell|tel|ph|number|no)\b\.?\W{0,6}$/i;

const INDIAN_MOBILE = /(?<![A-Za-z0-9])(?:(?:\+|00)?91[ -]?)?(?:0[ -]?)?[6-9]\d(?:[ -]?\d){8}(?!\d)/dg;
const INDIAN_LANDLINE = /(?<![A-Za-z0-9])(?:(?:\+|00)91[ -]?0?|0)[1-9]\d{1,3}[ -]?\d(?:[ -]?\d){5,7}(?!\d)/dg;
const INTL_PHONE = /(?<![A-Za-z0-9])(?:\+|00)[1-9]\d{0,2}(?:[ .()-]*\d){6,13}(?!\d)/dg;

function stripIndianPrefix(digits: string): string {
  let national = digits;
  if (national.length > 10 && national.startsWith('91')) national = national.slice(2);
  if (national.length > 10 && national.startsWith('0')) national = national.slice(1);
  return national;
}

const phone: DetectorDef = {
  id: 'phone',
  categories: ['phone', 'intl_phone'],
  run: (text) => {
    const out: RawMatch[] = [];
    const push = (
      category: 'phone' | 'intl_phone',
      index: number,
      value: string,
      confidence: Confidence,
    ): void => {
      out.push({ category, start: index, end: index + value.length, confidence, detector: 'phone' });
    };

    for (const match of text.matchAll(INDIAN_MOBILE)) {
      const value = match[0];
      const digits = value.replace(/\D/g, '');
      if (stripIndianPrefix(digits).length !== 10) continue;
      const cue = hasCueNear(text, match.index, match.index + value.length, PHONE_CUE, 20);
      const marked = /^(?:\+|00)?91|^0|[ -]/.test(value);
      push('phone', match.index, value, cue || marked ? 'high' : 'medium');
    }

    for (const match of text.matchAll(INDIAN_LANDLINE)) {
      const value = match[0];
      if (stripIndianPrefix(value.replace(/\D/g, '')).length !== 11 - 1) continue;
      const cue = hasCueNear(text, match.index, match.index + value.length, PHONE_CUE, 20);
      push('phone', match.index, value, cue || /^(?:\+|00)91/.test(value) ? 'high' : 'medium');
    }

    for (const match of text.matchAll(INTL_PHONE)) {
      const value = match[0];
      const digits = value.replace(/\D/g, '').replace(/^00/, '');
      if (digits.length < 8 || digits.length > 15) continue;
      if (digits.startsWith('91')) continue; // handled as Indian numbers above
      push('intl_phone', match.index, value, 'high');
    }
    return out;
  },
};

// ---- date of birth ----

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const DOB_VALUE = [
  '\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}',
  '\\d{4}-\\d{1,2}-\\d{1,2}',
  `\\d{1,2}(?:st|nd|rd|th)?[ -]+${MONTH},?[ -]+\\d{2,4}`,
  `${MONTH}[ -]+\\d{1,2}(?:st|nd|rd|th)?,?[ -]+\\d{2,4}`,
].join('|');

function plausibleBirthDate(value: string): boolean {
  const thisYear = new Date().getFullYear();
  const yearOk = (y: number): boolean => (y >= 1900 && y <= thisYear) || (y >= 0 && y <= 99);
  const numeric = value.split(/[/.-]/);
  if (numeric.length === 3 && numeric.every((p) => /^\d+$/.test(p))) {
    const [a = 0, b = 0, c = 0] = numeric.map(Number);
    if ((numeric[0]?.length ?? 0) === 4) return yearOk(a) && b >= 1 && b <= 12 && c >= 1 && c <= 31;
    const validDayMonth = (a >= 1 && a <= 31 && b >= 1 && b <= 12) || (b >= 1 && b <= 31 && a >= 1 && a <= 12);
    return validDayMonth && yearOk(c);
  }
  const year = Number(/(\d{4}|\d{2})\D*$/.exec(value)?.[1] ?? NaN);
  return yearOk(year);
}

const dob = cueDetector({
  id: 'dob',
  category: 'dob',
  cue: "\\b(?:dob|d\\.o\\.b\\.?|date\\s+of\\s+birth|birth\\s*date|birthday|born(?:\\s+on)?|b'?day)",
  value: DOB_VALUE,
  accept: (value) => (plausibleBirthDate(value) ? 'high' : null),
});

// ---- PIN code ----

const pinCode = cueDetector({
  id: 'pin_code',
  category: 'pin_code',
  cue: '\\b(?:pin\\s*code|pincode|postal\\s*code|post\\s*code|zip(?:\\s*code)?)',
  value: '[1-9]\\d{2}\\s?\\d{3}(?!\\d)',
});

// ---- names from explicit cues ----

const TITLE = '(?:(?:mr|mrs|ms|miss|dr|shri|smt|sri|prof)\\.?\\s+)?';
const NAME_WORDS = "([\\p{L}\\p{M}][\\p{L}\\p{M}'.-]*(?:[ \\t]+[\\p{L}\\p{M}][\\p{L}\\p{M}'.-]*){0,3})";

interface NameCue {
  id: string;
  cue: string;
  /** Allow lower-case names (people often type "my name is rahul"). */
  lowercaseOk: boolean;
}

const NAME_CUES: NameCue[] = [
  { id: 'my_name_is', cue: '\\bmy\\s+(?:full\\s+)?name\\s+is', lowercaseOk: true },
  {
    id: 'name_label',
    cue: '\\b(?:(?:full|first|last|middle|sur|candidate|patient|customer|applicant)\\s*)?name\\s*[:=-]',
    lowercaseOk: false,
  },
  {
    id: 'relative_name',
    cue: "\\b(?:father|mother|guardian|spouse|husband|wife)(?:'?s)?\\s+name\\s*(?:is|[:=-])?",
    lowercaseOk: false,
  },
  { id: 'relation_of', cue: '\\b(?:[sdwc]/o|(?:son|daughter|wife|husband)\\s+of)\\b', lowercaseOk: false },
];

const NAME_STOPWORDS = new Set([
  'and', 'but', 'i', 'am', 'is', 'from', 'live', 'lives', 'work', 'works', 'a', 'the', 'in', 'at', 'of',
  'to', 'so', 'as', 'my', 'me', 'here', 'how', 'who', 'what', 'ok', 'okay', 'please', 'thanks', 'thank',
]);

function isCapitalizedOrUncased(word: string): boolean {
  const first = [...word][0] ?? '';
  return first !== first.toLowerCase() || first === first.toUpperCase();
}

function nameDetector(cue: NameCue): DetectorDef {
  const regex = new RegExp(`(?:${cue.cue})\\s*${TITLE}${NAME_WORDS}`, 'giud');
  return {
    id: cue.id,
    categories: ['name'],
    run: (text) => {
      const out: RawMatch[] = [];
      for (const match of text.matchAll(regex)) {
        const span = match.indices?.[1];
        const group = match[1];
        if (!span || group === undefined) continue;

        let keptEnd = -1;
        for (const word of group.matchAll(/\S+/g)) {
          const token = word[0].replace(/[.,;:!?]+$/, '');
          const keep = cue.lowercaseOk
            ? !NAME_STOPWORDS.has(token.toLowerCase())
            : isCapitalizedOrUncased(token) && !NAME_STOPWORDS.has(token.toLowerCase());
          if (!keep || (token.length < 2 && !word[0].endsWith('.'))) break; // initials like "K." are fine
          keptEnd = word.index + token.length;
          // A full stop after a longer word ends the sentence ("Menon. Email"); initials ("K.") do not.
          if (word[0].endsWith('.') && token.length > 2) break;
        }
        if (keptEnd < 0) continue;
        out.push({
          category: 'name',
          start: span[0],
          end: span[0] + keptEnd,
          confidence: 'medium',
          detector: cue.id,
        });
      }
      return out;
    },
  };
}

// ---- addresses from explicit cues ----

const address = patternDetector({
  id: 'address',
  category: 'address',
  pattern:
    '(?:\\baddress\\s*(?:is\\s*)?[:=-]|\\b(?:residing|resident|living|lives|located|staying|stays)\\s+(?:at|in))\\s*([^\\n]{10,200}?)(?:(?<=[A-Za-z]{4}|\\d)\\.\\s+(?=[A-Z])|[.\\s]*(?:\\n|$))',
  flags: 'i',
  group: 1,
  accept: (value) => {
    const commas = (value.match(/,/g) ?? []).length;
    const hasDigit = /\d/.test(value);
    return commas >= 2 || (commas >= 1 && hasDigit) ? 'medium' : null;
  },
});

export const personalDetectors: DetectorDef[] = [
  email,
  phone,
  dob,
  pinCode,
  ...NAME_CUES.map(nameDetector),
  address,
];