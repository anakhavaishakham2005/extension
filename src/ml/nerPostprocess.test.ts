import { describe, expect, it } from 'vitest';
import {
  chunkText,
  dedupeEntities,
  entitiesFromTokens,
  labelToCategory,
  scoreToConfidence,
} from './nerPostprocess';

describe('chunkText', () => {
  it('returns nothing for blank text and one chunk for short text', () => {
    expect(chunkText('   ')).toEqual([]);
    expect(chunkText('hello world')).toEqual([{ start: 0, text: 'hello world' }]);
  });

  it('splits long text at word boundaries, covers everything and overlaps neighbours', () => {
    const text = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' ');
    const chunks = chunkText(text, 300, 60);

    expect(chunks.length).toBeGreaterThan(5);
    for (const chunk of chunks) {
      expect(chunk.text.length).toBeLessThanOrEqual(300);
      expect(text.slice(chunk.start, chunk.start + chunk.text.length)).toBe(chunk.text);
      const before = text.charAt(chunk.start - 1);
      expect(chunk.start === 0 || /\s/.test(before)).toBe(true); // never starts inside a word
    }
    for (let i = 1; i < chunks.length; i += 1) {
      const previous = chunks[i - 1];
      const current = chunks[i];
      expect(current && previous && current.start < previous.start + previous.text.length).toBe(true);
    }
    const last = chunks[chunks.length - 1];
    expect(last && last.start + last.text.length).toBe(text.length);
  });

  it('still makes progress on text without spaces', () => {
    const chunks = chunkText('a'.repeat(2000), 500, 50);
    expect(chunks.length).toBeGreaterThan(3);
    const last = chunks[chunks.length - 1];
    expect(last && last.start + last.text.length).toBe(2000);
  });
});

describe('labels and scores', () => {
  it('keeps only people and places', () => {
    expect(labelToCategory('PER')).toBe('name');
    expect(labelToCategory('B-LOC')).toBe('location');
    expect(labelToCategory('ORG')).toBeNull();
    expect(labelToCategory('MISC')).toBeNull();
    expect(labelToCategory(undefined)).toBeNull();
  });

  it('never rates model results above medium', () => {
    expect(scoreToConfidence(0.999)).toBe('medium');
    expect(scoreToConfidence(0.9)).toBe('medium');
    expect(scoreToConfidence(0.8)).toBe('low');
    expect(scoreToConfidence(0.5)).toBeNull();
  });
});

describe('entitiesFromTokens', () => {
  const text = 'Hi, my name is Rahul Menon and I live in Kochi.';

  it('finds the character range of each entity', () => {
    const entities = entitiesFromTokens(text, [
      { word: 'Rahul Menon', entity_group: 'PER', score: 0.99 },
      { word: 'Kochi', entity_group: 'LOC', score: 0.98 },
    ]);
    expect(entities.map((e) => [e.category, text.slice(e.start, e.end)])).toEqual([
      ['name', 'Rahul Menon'],
      ['location', 'Kochi'],
    ]);
  });

  it('ignores organizations, low scores and words it cannot find', () => {
    const entities = entitiesFromTokens(text, [
      { word: 'Kochi', entity_group: 'ORG', score: 0.99 },
      { word: 'Rahul', entity_group: 'PER', score: 0.4 },
      { word: '[UNK]', entity_group: 'PER', score: 0.99 },
    ]);
    expect(entities).toEqual([]);
  });

  it('matches regardless of spacing and case differences in the decoded word', () => {
    const t = "Ask O'Neil about it";
    const [entity] = entitiesFromTokens(t, [{ word: "o ' neil", entity_group: 'PER', score: 0.95 }]);
    expect(t.slice(entity?.start, entity?.end)).toBe("O'Neil");
  });

  it('assigns repeated words to successive occurrences', () => {
    const t = 'Rahul met Rahul';
    const entities = entitiesFromTokens(t, [
      { word: 'Rahul', entity_group: 'PER', score: 0.99 },
      { word: 'Rahul', entity_group: 'PER', score: 0.99 },
    ]);
    expect(entities.map((e) => e.start)).toEqual([0, 10]);
  });
});

describe('dedupeEntities', () => {
  it('keeps the better of two overlapping entities', () => {
    const result = dedupeEntities([
      { category: 'name', start: 0, end: 5, score: 0.9 },
      { category: 'name', start: 2, end: 8, score: 0.99 },
      { category: 'location', start: 20, end: 25, score: 0.95 },
    ]);
    expect(result).toEqual([
      { category: 'name', start: 2, end: 8, score: 0.99 },
      { category: 'location', start: 20, end: 25, score: 0.95 },
    ]);
  });
});