import { detectPii } from '../detection/engine';
import type { Confidence, Detection, PiiCategory } from '../detection/types';

/** Detections of one category in `text`. */
export function find(text: string, category: PiiCategory): Detection[] {
  return detectPii(text).filter((d) => d.category === category);
}

/** `value (confidence)` strings for one category, for compact assertions. */
export function summary(text: string, category: PiiCategory): string[] {
  return find(text, category).map((d) => `${d.value} (${d.confidence})`);
}

export function confidenceOf(text: string, category: PiiCategory): Confidence | undefined {
  return find(text, category)[0]?.confidence;
}