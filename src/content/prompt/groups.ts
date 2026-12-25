import { redactForDisplay } from '../../detection/redact';
import { CATEGORY_INFO, CONFIDENCE_RANK, type Confidence, type Detection, type PiiCategory } from '../../detection/types';
import { mappingKey } from '../../mapping/normalize';
import { fingerprint } from './fingerprint';

/** One distinct sensitive value; repeated occurrences of it in the prompt are folded together. */
export interface DetectionGroup {
  id: number;
  category: PiiCategory;
  label: string;
  /** Comparison key (category + normalized value), the same one the mapping uses. */
  key: string;
  /** First occurrence as typed. Sensitive: keep in memory only while the dialog is open. */
  value: string;
  /** Safe to show: high-risk values are partly hidden and long values are shortened. */
  display: string;
  count: number;
  confidence: Confidence;
  spans: Array<{ start: number; end: number }>;
}

const MAX_DISPLAY_CHARS = 60;

function displayValue(value: string, category: PiiCategory): string {
  const shown = redactForDisplay(value.replace(/\s+/g, ' ').trim(), category);
  return shown.length > MAX_DISPLAY_CHARS ? `${shown.slice(0, MAX_DISPLAY_CHARS)}\u2026` : shown;
}

/** Groups detections by distinct value, in order of first appearance. */
export function groupDetections(detections: readonly Detection[]): DetectionGroup[] {
  const groups = new Map<string, DetectionGroup>();
  for (const d of detections) {
    const key = `${d.category}:${mappingKey(d.category, d.value)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
      existing.spans.push({ start: d.start, end: d.end });
      if (CONFIDENCE_RANK[d.confidence] > CONFIDENCE_RANK[existing.confidence]) existing.confidence = d.confidence;
      continue;
    }
    groups.set(key, {
      id: groups.size,
      category: d.category,
      label: CATEGORY_INFO[d.category].label,
      key,
      value: d.value,
      display: displayValue(d.value, d.category),
      count: 1,
      confidence: d.confidence,
      spans: [{ start: d.start, end: d.end }],
    });
  }
  return [...groups.values()];
}

/** Identifies a set of findings (order independent) without keeping the values. */
export function groupSignature(groups: readonly DetectionGroup[]): string {
  return fingerprint(
    groups
      .map((g) => g.key)
      .sort()
      .join('\n'),
  );
}