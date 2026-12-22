import type { DetectorDef } from '../types';
import { digitsOnly, gstinChecksumValid, verhoeffValid } from '../validators';
import { cueDetector, hasCueNear, minDigits, patternDetector } from './util';

const AADHAAR_CUE = /aadhaar|aadhar|adhaar|adhar|uidai|\buid\b/i;

const aadhaar = patternDetector({
  id: 'aadhaar',
  category: 'aadhaar',
  pattern: '(?<!\\d[ -]?)[2-9]\\d{3}[ -]?\\d{4}[ -]?\\d{4}(?![ -]?\\d)',
  accept: (value, { text, start, end }) => {
    const digits = digitsOnly(value);
    const cue = hasCueNear(text, start, end, AADHAAR_CUE, 40, 30);
    if (verhoeffValid(digits)) return cue ? 'high' : 'medium';
    // A matching pattern alone is not proof: without the checksum, require an Aadhaar cue.
    return cue ? 'low' : null;
  },
});

const VOTER_CUE = /voter|epic|election\s+(?:card|id)/i;

const pan = patternDetector({
  id: 'pan',
  category: 'pan',
  pattern: '(?<![A-Za-z0-9])[A-Z]{3}[PCHABGJLFT][A-Z]\\d{4}[A-Z](?![A-Za-z0-9])',
  flags: 'i',
  accept: (value, { text, start, end }) => {
    if (value === value.toUpperCase()) return 'high';
    return hasCueNear(text, start, end, /\bpan\b/i, 40, 20) ? 'medium' : null;
  },
});

const voterId = patternDetector({
  id: 'voter_id',
  category: 'voter_id',
  pattern: '(?<![A-Za-z0-9])[A-Z]{3}\\d{7}(?![A-Za-z0-9])',
  flags: 'i',
  accept: (_value, { text, start, end }) => (hasCueNear(text, start, end, VOTER_CUE, 40, 20) ? 'high' : 'low'),
});

const passportIndia = cueDetector({
  id: 'passport',
  category: 'passport',
  cue: '\\bpassport(?:\\s*(?:no\\b\\.?|number\\b|num\\b|#|id\\b))?',
  value: '[A-PR-WY][1-9]\\d{6}(?!\\d)',
});

const STATE_CODES =
  'AN|AP|AR|AS|BR|CH|CG|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|OR|PB|PY|RJ|SK|TN|TR|TS|UK|UA|UP|WB';

const drivingLicence = patternDetector({
  id: 'driving_licence',
  category: 'driving_licence',
  pattern: `(?<![A-Za-z0-9])(?:${STATE_CODES})[ -]?\\d{2}[ -]?(?:19|20)\\d{2}\\d{7}(?![A-Za-z0-9])`,
  flags: 'i',
  accept: (_value, { text, start, end }) =>
    hasCueNear(text, start, end, /driving|licen[cs]e|\bdl\b/i, 40, 20) ? 'high' : 'medium',
});

const rationCard = cueDetector({
  id: 'ration_card',
  category: 'ration_card',
  cue: '\\bration\\s*card',
  value: '[A-Za-z0-9/-]{8,16}',
  accept: minDigits(6, 'medium'),
});

const uanCue = cueDetector({
  id: 'uan',
  category: 'uan',
  cue: '\\b(?:uan|universal\\s+account\\s+number|epfo|pf\\s*(?:no\\b\\.?|number\\b|account))',
  value: '(?<!\\d)\\d{12}(?!\\d)',
});

const pfAccount = patternDetector({
  id: 'pf_account',
  category: 'uan',
  pattern: '(?<![A-Za-z0-9])[A-Z]{2}/[A-Z]{2,3}/\\d{5,7}/\\d{3}/\\d{3,7}(?![A-Za-z0-9])',
  flags: 'i',
});

const esic = cueDetector({
  id: 'esic',
  category: 'esic',
  cue: '\\b(?:esic|esi)\\b(?:\\s*ip)?',
  value: '(?<!\\d)(?:\\d{17}|\\d{10})(?!\\d)',
});

const abhaFormatted = patternDetector({
  id: 'abha_formatted',
  category: 'abha',
  pattern: '(?<!\\d)\\d{2}-\\d{4}-\\d{4}-\\d{4}(?!\\d)',
});

const abhaCue = cueDetector({
  id: 'abha_cue',
  category: 'abha',
  cue: '\\babha\\b(?:\\s*(?:number|no\\b\\.?|id|health\\s+id))?',
  value: '(?<!\\d)\\d{14}(?!\\d)',
});

const abhaAddress = patternDetector({
  id: 'abha_address',
  category: 'abha',
  pattern: '(?<![A-Za-z0-9._])[A-Za-z0-9._]{4,50}@(?:abdm|sbx)\\b',
  flags: 'i',
});

const GST_STATES = new Set([
  ...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, '0')),
  '97',
  '99',
]);

const gstin = patternDetector({
  id: 'gstin',
  category: 'gstin',
  pattern: '(?<![A-Za-z0-9])\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z](?![A-Za-z0-9])',
  flags: 'i',
  accept: (value) => {
    if (!GST_STATES.has(value.slice(0, 2))) return null;
    return gstinChecksumValid(value.toUpperCase()) ? 'high' : 'medium';
  },
});

export const indianDetectors: DetectorDef[] = [
  aadhaar,
  pan,
  voterId,
  passportIndia,
  drivingLicence,
  rationCard,
  uanCue,
  pfAccount,
  esic,
  abhaFormatted,
  abhaCue,
  abhaAddress,
  gstin,
];