import { resolveOverlaps } from './merge';
import { CATEGORY_INFO, type Detection } from './types';
import { scoreToConfidence } from '../ml/nerPostprocess';
import type { NerEntity } from '../shared/ml';

/** Turns model results (character ranges) into detections for the text that was analysed. */
export function nerToDetections(text: string, entities: readonly NerEntity[]): Detection[] {
  const out: Detection[] = [];
  for (const entity of entities) {
    const confidence = scoreToConfidence(entity.score);
    if (!confidence || entity.start < 0 || entity.end > text.length || entity.end <= entity.start) continue;
    out.push({
      category: entity.category,
      start: entity.start,
      end: entity.end,
      value: text.slice(entity.start, entity.end),
      confidence,
      detector: 'ner',
    });
  }
  return out;
}

const MODEL_ORDER_OFFSET = 100_000;

/**
 * Merges regex detections with model detections. On overlap the higher confidence wins, then the longer
 * span, then regex over model. Categories that are not enabled are dropped.
 */
export function combineDetections(
  regex: readonly Detection[],
  model: readonly Detection[],
  enabled?: ReadonlySet<keyof typeof CATEGORY_INFO>,
): Detection[] {
  const ranked = [
    ...regex.map((d, i) => ({ ...d, order: i })),
    ...model.map((d, i) => ({ ...d, order: MODEL_ORDER_OFFSET + i })),
  ].filter((d) => !enabled || enabled.has(d.category));
  return resolveOverlaps(ranked).map((d) => ({
    category: d.category,
    start: d.start,
    end: d.end,
    value: d.value,
    confidence: d.confidence,
    detector: d.detector,
  }));
}