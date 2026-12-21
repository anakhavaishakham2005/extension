import type { Confidence, DetectorDef, PiiCategory, RawMatch } from '../types';

export interface MatchContext {
  text: string;
  start: number;
  end: number;
}

export type Accept = (value: string, context: MatchContext) => Confidence | null;

export interface PatternSpec {
  id: string;
  category: PiiCategory;
  /** Regex source. */
  pattern: string;
  /** Extra regex flags (the engine always adds g and d). */
  flags?: string;
  /** Capture group holding the sensitive value; 0 = whole match. */
  group?: number;
  /** Return a confidence to keep the match or null to drop it. Default: 'high'. */
  accept?: Accept;
}

/** A detector for one regex. */
export function patternDetector(spec: PatternSpec): DetectorDef {
  const regex = new RegExp(spec.pattern, `gd${spec.flags ?? ''}`);
  const group = spec.group ?? 0;
  return {
    id: spec.id,
    categories: [spec.category],
    run: (text) => {
      const out: RawMatch[] = [];
      for (const match of text.matchAll(regex)) {
        const span = match.indices?.[group];
        const value = match[group];
        if (!span || value === undefined) continue;
        const context: MatchContext = { text, start: span[0], end: span[1] };
        const confidence = spec.accept ? spec.accept(value, context) : 'high';
        if (confidence) {
          out.push({
            category: spec.category,
            start: span[0],
            end: span[1],
            confidence,
            detector: spec.id,
          });
        }
      }
      return out;
    },
  };
}

/** Words that may sit between a cue ("customer id") and its value ("is", ":", "no."). */
const DEFAULT_GAP = '(?:[\\s:=#\\-.,]|\\b(?:is|are|was|no|number)\\b){0,10}';

export interface CueSpec {
  id: string;
  category: PiiCategory;
  /** Regex source for the cue words. Matched case-insensitively. */
  cue: string;
  /** Regex source for the value (use non-capturing groups only). */
  value: string;
  gap?: string;
  accept?: Accept;
}

/** A detector for "<cue words> <separator> <value>": only the value is reported. */
export function cueDetector(spec: CueSpec): DetectorDef {
  return patternDetector({
    id: spec.id,
    category: spec.category,
    pattern: `(?:${spec.cue})${spec.gap ?? DEFAULT_GAP}(${spec.value})`,
    flags: 'i',
    group: 1,
    ...(spec.accept ? { accept: spec.accept } : {}),
  });
}

/** True when the cue appears within `before` characters before `start` or `after` characters after `end`. */
export function hasCueNear(text: string, start: number, end: number, cue: RegExp, before = 40, after = 0): boolean {
  if (cue.test(text.slice(Math.max(0, start - before), start))) return true;
  return after > 0 && cue.test(text.slice(end, end + after));
}

export function digitCount(value: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 48 && code <= 57) count += 1;
  }
  return count;
}

/** Accepts values with at least `min` digits (identifier-like), as 'high'. */
export function minDigits(min: number, confidence: Confidence = 'high'): Accept {
  return (value) => (digitCount(value) >= min ? confidence : null);
}