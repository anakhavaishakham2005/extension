import type { DetectorDef } from '../types';
import { cueDetector, patternDetector } from './util';

const NOT_A_SECRET = new Set([
  'required', 'incorrect', 'invalid', 'wrong', 'reset', 'change', 'changed', 'expired', 'protected',
  'manager', 'hint', 'policy', 'field', 'input', 'strength', 'length', 'rules', 'requirements', 'the',
  'for', 'not', 'set', 'you', 'your', 'hidden', 'saved', 'correct', 'short', 'long', 'weak', 'strong',
  'must', 'should', 'will', 'and', 'that', 'this', 'was', 'were', 'can', 'cannot', 'match', 'update',
  'updated', 'confirm', 'empty', 'blank', 'null', 'none', 'unknown', 'here', 'below', 'above',
]);

const SEPARATOR = '\\s*(?:(?:\\bis\\b|\\bwas\\b)\\s*[:=]?|[:=])\\s*["\']?';

const password = cueDetector({
  id: 'password',
  category: 'password',
  cue: '\\b(?:password|passwd|pwd|passcode)',
  gap: SEPARATOR,
  value: '[^\\s"\',;]{3,128}',
  accept: (value) => {
    if (NOT_A_SECRET.has(value.toLowerCase()) || /^[*\u2022x.-]+$/i.test(value)) return null;
    return /[^A-Za-z]/.test(value) ? 'high' : 'medium';
  },
});

const bankPin = cueDetector({
  id: 'pin',
  category: 'password',
  cue: '\\b(?:(?:atm|debit|credit|card|upi|bank|mobile)\\s*pin|mpin|m-pin|tpin|t-pin)\\b',
  gap: SEPARATOR,
  value: '\\d{4,6}(?!\\d)',
});

const OTP_CUES =
  'otp|one[\\s-]?time\\s+(?:password|passcode|pin|code)|verification\\s+code|authentication\\s+code|auth\\s+code|login\\s+code|2fa\\s+code|mfa\\s+code|security\\s+code';

const otpAfterCue = cueDetector({
  id: 'otp',
  category: 'otp',
  cue: `\\b(?:${OTP_CUES})\\b`,
  gap: '[^\\d\\n]{0,25}?',
  value: '(?:\\d{4,8}|\\d{3}[ -]\\d{3})(?!\\d)',
});

const otpBeforeCue = patternDetector({
  id: 'otp_reverse',
  category: 'otp',
  pattern: `(?<!\\d)(\\d{4,8})\\s+is\\s+(?:your|the)\\s+(?:${OTP_CUES})\\b`,
  flags: 'i',
  group: 1,
});

const apiKeyPrefix = patternDetector({
  id: 'api_key_prefix',
  category: 'api_key',
  pattern:
    '\\b(?:sk-ant-[A-Za-z0-9_-]{20,}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[0-9A-Za-z_-]{35}|xox[baprs]-[A-Za-z0-9-]{10,}|(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}|hf_[A-Za-z0-9]{30,})(?![A-Za-z0-9_-])',
});

const apiKeyCue = cueDetector({
  id: 'api_key_cue',
  category: 'api_key',
  cue: '\\b(?:api[_\\s-]?key|apikey|secret[_\\s-]?key|client[_\\s-]?secret|api[_\\s-]?secret|auth[_\\s-]?key)\\b',
  gap: SEPARATOR,
  value: '[A-Za-z0-9_\\-./+=]{16,}',
  accept: (value) => (/\d/.test(value) ? 'high' : 'medium'),
});

const jwt = patternDetector({
  id: 'jwt',
  category: 'access_token',
  pattern: '\\beyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}',
});

const bearer = patternDetector({
  id: 'bearer',
  category: 'access_token',
  pattern: '\\bBearer\\s+([A-Za-z0-9._~+/-]{20,}=*)',
  flags: 'i',
  group: 1,
});

const tokenCue = cueDetector({
  id: 'token_cue',
  category: 'access_token',
  cue: '\\b(?:access|auth|refresh|bearer|id)[_\\s-]?token\\b',
  gap: SEPARATOR,
  value: '[A-Za-z0-9._~+/=-]{16,}',
});

const privateKey = patternDetector({
  id: 'private_key',
  category: 'private_key',
  pattern:
    '-----BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-----[\\s\\S]*?(?:-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----|$)',
});

const recovery = cueDetector({
  id: 'recovery_code',
  category: 'recovery_code',
  cue: '\\b(?:(?:recovery|backup)\\s+(?:codes?|keys?)|seed\\s+phrase|mnemonic(?:\\s+phrase)?|recovery\\s+phrase)',
  gap: '\\s*(?:\\bis\\b|[:=])\\s*',
  value:
    '(?:(?:[A-Za-z]{3,8} ){11,23}[A-Za-z]{3,8}|(?=[A-Za-z0-9-]*\\d)(?:[A-Za-z0-9]{4,12}(?:-[A-Za-z0-9]{4,12})+|[A-Za-z0-9]{8,16}))',
});

const sessionCookie = patternDetector({
  id: 'session_cookie',
  category: 'session_id',
  pattern: '\\b(?:JSESSIONID|PHPSESSID|ASP\\.NET_SessionId|sessionid|session_id|sessid|connect\\.sid)=([^;\\s]{12,})',
  flags: 'i',
  group: 1,
});

const sessionCue = cueDetector({
  id: 'session_cue',
  category: 'session_id',
  cue: '\\bsession[_\\s-]?(?:id|key|token)\\b',
  gap: SEPARATOR,
  value: '[A-Za-z0-9%._\\-]{16,}',
});

export const credentialDetectors: DetectorDef[] = [
  privateKey,
  apiKeyPrefix,
  jwt,
  bearer,
  apiKeyCue,
  tokenCue,
  sessionCookie,
  sessionCue,
  otpAfterCue,
  otpBeforeCue,
  password,
  bankPin,
  recovery,
];