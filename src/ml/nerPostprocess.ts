import type { Confidence } from '../detection/types';
import type { NerCategory, NerEntity } from '../shared/ml';

/** One grouped prediction from the token-classification pipeline (`aggregation_strategy: "simple"`). */
export interface RawToken {
  word: string;
  score: number;
  entity_group?: string | undefined;
  entity?: string | undefined;
}

export interface Chunk {
  /** Offset of the chunk in the full text. */
  start: number;
  text: string;
}

/**
 * Splits text into pieces the model can handle (BERT reads at most 512 tokens). Breaks at spaces or
 * newlines and overlaps neighbours slightly so a name on the boundary is seen whole at least once.
 */
export function chunkText(text: string, maxChars = 800, overlap = 80): Chunk[] {
  if (text.trim() === '') return [];
  if (text.length <= maxChars) return [{ start: 0, text }];

  const chunks: Chunk[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + maxChars);
    if (end < text.length) {
      const windowStart = Math.max(start, end - 200);
      const window = text.slice(windowStart, end);
      const cut = Math.max(window.lastIndexOf('\n'), window.lastIndexOf(' '));
      if (cut > 0) end = windowStart + cut + 1;
    }
    chunks.push({ start, text: text.slice(start, end) });
    if (end >= text.length) break;

    // Next chunk starts inside the overlap, at a word boundary.
    let next = Math.max(end - overlap, start + 1);
    const gap = /\s/.exec(text.slice(next, end));
    if (gap) next += gap.index + 1;
    start = next;
  }
  return chunks;
}

export function labelToCategory(label: string | undefined): NerCategory | null {
  const group = (label ?? '').replace(/^[BIES]-/, '');
  if (group === 'PER') return 'name';
  if (group === 'LOC') return 'location';
  return null; // organizations and miscellaneous entities are not personal data here
}

/** Model scores below 0.7 are dropped. ML results never rate above 'medium'; only validated matches are 'high'. */
export function scoreToConfidence(score: number): Confidence | null {
  if (score >= 0.9) return 'medium';
  if (score >= 0.7) return 'low';
  return null;
}

/**
 * Transformers.js returns the decoded words but no character offsets, so each word is located in the
 * chunk by matching its letters in order (ignoring spaces and case). Words that cannot be found are skipped.
 */
export function entitiesFromTokens(chunk: string, tokens: readonly RawToken[]): NerEntity[] {
  let haystack = '';
  const map: number[] = [];
  for (let i = 0; i < chunk.length; i += 1) {
    const ch = chunk.charAt(i);
    if (/\s/.test(ch)) continue;
    const lower = ch.toLowerCase();
    haystack += lower;
    for (let k = 0; k < lower.length; k += 1) map.push(i);
  }

  const found: NerEntity[] = [];
  let cursor = 0;
  for (const token of tokens) {
    const target = token.word.replace(/\s+/g, '').toLowerCase();
    if (target.length < 2) continue;
    const index = haystack.indexOf(target, cursor);
    if (index < 0) continue;
    cursor = index + target.length; // keep moving forward, even for entities we ignore

    const category = labelToCategory(token.entity_group ?? token.entity);
    if (!category || scoreToConfidence(token.score) === null) continue;
    const start = map[index];
    const last = map[index + target.length - 1];
    if (start === undefined || last === undefined) continue;
    found.push({ category, start, end: last + 1, score: token.score });
  }
  return found;
}

/** Removes entities that overlap an earlier or better one (chunk overlaps produce duplicates). */
export function dedupeEntities(entities: readonly NerEntity[]): NerEntity[] {
  const sorted = [...entities].sort((a, b) => b.score - a.score || a.start - b.start);
  const kept: NerEntity[] = [];
  for (const entity of sorted) {
    if (!kept.some((other) => entity.start < other.end && other.start < entity.end)) kept.push(entity);
  }
  return kept.sort((a, b) => a.start - b.start);
}