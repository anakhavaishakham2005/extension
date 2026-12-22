import type { DetectorDef } from '../types';
import { digitsOnly, ibanValid, luhnValid } from '../validators';
import { cueDetector, hasCueNear, minDigits, patternDetector } from './util';

const usSsnFormatted = patternDetector({
  id: 'us_ssn',
  category: 'us_ssn',
  pattern: '(?<![\\d-])(?!000|666|9\\d\\d)\\d{3}[- ](?!00)\\d{2}[- ](?!0000)\\d{4}(?![\\d-])',
});

const usSsnCue = cueDetector({
  id: 'us_ssn_cue',
  category: 'us_ssn',
  cue: '\\b(?:ssn|social\\s+security(?:\\s+(?:no\\b\\.?|number\\b))?)',
  value: '(?!000|666|9\\d\\d)\\d{3}-?(?!00)\\d{2}-?(?!0000)\\d{4}(?!\\d)',
});

const NINO_EXCLUDED = new Set(['BG', 'GB', 'NK', 'KN', 'TN', 'NT', 'ZZ']);

const ukNino = patternDetector({
  id: 'uk_nino',
  category: 'uk_nino',
  pattern:
    '(?<![A-Za-z0-9])(?![DFIQUV])[A-CEGHJ-PR-TW-Z](?![DFIQUVO])[A-CEGHJ-NPR-TW-Z] ?\\d{2} ?\\d{2} ?\\d{2} ?[A-D](?![A-Za-z0-9])',
  flags: 'i',
  accept: (value, { text, start, end }) => {
    if (NINO_EXCLUDED.has(value.slice(0, 2).toUpperCase())) return null;
    if (value === value.toUpperCase()) return 'high';
    return hasCueNear(text, start, end, /national\s+insurance|\bnino?\b/i, 40, 20) ? 'high' : null;
  },
});

const caSinFormatted = patternDetector({
  id: 'ca_sin',
  category: 'ca_sin',
  pattern: '(?<![\\d-])[1-79]\\d{2}[- ]\\d{3}[- ]\\d{3}(?![\\d-])',
  accept: (value) => (luhnValid(digitsOnly(value)) ? 'high' : null),
});

const caSinCue = cueDetector({
  id: 'ca_sin_cue',
  category: 'ca_sin',
  cue: '\\b(?:sin|social\\s+insurance\\s+number)\\b',
  value: '(?<!\\d)[1-79]\\d{8}(?!\\d)',
  accept: (value) => (luhnValid(value) ? 'high' : null),
});

const iban = patternDetector({
  id: 'iban',
  category: 'iban',
  pattern: '(?<![A-Za-z0-9])[A-Z]{2}\\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?(?![A-Za-z0-9])',
  flags: 'i',
  accept: (value) => (ibanValid(value.replace(/\s/g, '').toUpperCase()) ? 'high' : null),
});

const swift = cueDetector({
  id: 'swift',
  category: 'swift',
  cue: '\\b(?:swift|bic)(?:\\s*(?:code|no\\b\\.?|number\\b))?',
  value: '[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?(?![A-Za-z0-9])',
  // Upper case only, so ordinary words after "swift" are not reported.
  accept: (value) => (value === value.toUpperCase() ? 'high' : null),
});

const intlPassport = cueDetector({
  id: 'intl_passport',
  category: 'intl_passport',
  cue: '\\bpassport(?:\\s*(?:no\\b\\.?|number\\b|num\\b|#|id\\b))?',
  value: '[A-Z0-9]{6,9}(?![A-Za-z0-9])',
  accept: minDigits(1, 'medium'),
});

const nationalId = cueDetector({
  id: 'national_id',
  category: 'national_id',
  cue: '\\b(?:national\\s+(?:id|identity|identification)(?:\\s*(?:card|no\\b\\.?|number\\b))?|nric|tax\\s+(?:id|identification)(?:\\s*(?:no\\b\\.?|number\\b))?|tin|id\\s+card\\s*(?:no\\b\\.?|number\\b))\\b',
  value: '[A-Za-z0-9-]{6,20}',
  accept: minDigits(5, 'medium'),
});

export const internationalDetectors: DetectorDef[] = [
  usSsnFormatted,
  usSsnCue,
  ukNino,
  caSinFormatted,
  caSinCue,
  iban,
  swift,
  intlPassport,
  nationalId,
];