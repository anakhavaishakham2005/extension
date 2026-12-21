import { DETECTORS } from './detectors';
import { resolveOverlaps, type RankedMatch } from './merge';
import { mapSpan, normalizeText } from './normalize';
import {
  CONFIDENCE_RANK,
  type DetectOptions,
  type Detection,
  type DetectorDef,
} from './types';

/** Texts longer than this are scanned in overlapping chunks to keep each pass cheap. */
const CHUNK_THRESHOLD = 40_000;
const CHUNK_SIZE = 20_000;
const CHUNK_OVERLAP = 1_000;

function runDetectors(defs: readonly DetectorDef[], text: string, offset: number, out: RankedMatch[]): void {
  defs.forEach((def) => {
    try {
      const order = DETECTORS.indexOf(def);
      for (const match of def.run(text)) {
        out.push({ ...match, start: match.start + offset, end: match.end + offset, order });
      }
    } catch {
      // One failing detector must never break the others. Errors can contain text, so nothing is logged.
    }
  });
}

/**
 * Finds sensitive values in `text` using regex, validation and checksums only (all local).
 * Returned detections hold the original values: never log or persist them.
 * Detection is best-effort and cannot guarantee that every sensitive value is found.
 */
export function detectPii(text: string, options: DetectOptions = {}): Detection[] {
  if (text.trim() === '') return [];

  const { enabled } = options;
  const minRank = CONFIDENCE_RANK[options.minConfidence ?? 'low'];
  const defs = DETECTORS.filter((def) => !enabled || def.categories.some((c) => enabled.has(c)));

  const norm = normalizeText(text);
  const ranked: RankedMatch[] = [];
  if (norm.text.length <= CHUNK_THRESHOLD) {
    runDetectors(defs, norm.text, 0, ranked);
  } else {
    for (let start = 0; start < norm.text.length; start += CHUNK_SIZE - CHUNK_OVERLAP) {
      runDetectors(defs, norm.text.slice(start, start + CHUNK_SIZE), start, ranked);
      if (start + CHUNK_SIZE >= norm.text.length) break;
    }
  }

  const kept = ranked.filter(
    (m) => CONFIDENCE_RANK[m.confidence] >= minRank && (!enabled || enabled.has(m.category)),
  );

  return resolveOverlaps(kept).map((m) => {
    const [start, end] = mapSpan(norm, m.start, m.end);
    return {
      category: m.category,
      start,
      end,
      value: text.slice(start, end),
      confidence: m.confidence,
      detector: m.detector,
    };
  });
}