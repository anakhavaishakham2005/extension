import { CONFIDENCE_RANK, type RawMatch } from './types';

export interface RankedMatch extends RawMatch {
  /** Position of the detector in the registry; earlier wins ties. */
  order: number;
}

function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Keeps a non-overlapping set. Higher confidence wins, then the longer span,
 * then the earlier detector. The result is sorted by position.
 */
export function resolveOverlaps(matches: readonly RankedMatch[]): RankedMatch[] {
  const sorted = [...matches].sort(
    (a, b) =>
      CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence] ||
      b.end - b.start - (a.end - a.start) ||
      a.order - b.order ||
      a.start - b.start,
  );

  const accepted: RankedMatch[] = []; // kept sorted by start; never overlapping
  for (const candidate of sorted) {
    // Binary search for the first accepted match that starts at or after the candidate.
    let low = 0;
    let high = accepted.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if ((accepted[mid]?.start ?? 0) < candidate.start) low = mid + 1;
      else high = mid;
    }
    const before = accepted[low - 1];
    const after = accepted[low];
    if ((before && overlaps(before, candidate)) || (after && overlaps(after, candidate))) continue;
    accepted.splice(low, 0, candidate);
  }
  return accepted;
}