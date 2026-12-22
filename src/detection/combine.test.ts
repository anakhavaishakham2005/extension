import { describe, expect, it } from 'vitest';
import { combineDetections, nerToDetections } from './combine';
import { detectPii } from './engine';
import type { PiiCategory } from './types';

describe('nerToDetections', () => {
  it('turns entities into detections for the analysed text', () => {
    const text = 'Hi Rahul from Kochi';
    const found = nerToDetections(text, [
      { category: 'name', start: 3, end: 8, score: 0.99 },
      { category: 'location', start: 14, end: 19, score: 0.8 },
    ]);
    expect(found.map((d) => [d.category, d.value, d.confidence, d.detector])).toEqual([
      ['name', 'Rahul', 'medium', 'ner'],
      ['location', 'Kochi', 'low', 'ner'],
    ]);
  });

  it('drops invalid ranges and low scores', () => {
    const text = 'Hi Rahul';
    expect(
      nerToDetections(text, [
        { category: 'name', start: 5, end: 99, score: 0.99 },
        { category: 'name', start: 3, end: 3, score: 0.99 },
        { category: 'name', start: 3, end: 8, score: 0.3 },
      ]),
    ).toEqual([]);
  });
});

describe('combineDetections', () => {
  it('adds model detections next to regex detections', () => {
    const text = 'Rahul lives in Kochi, mail rahul@gmail.com';
    const regex = detectPii(text);
    const model = nerToDetections(text, [
      { category: 'name', start: 0, end: 5, score: 0.99 },
      { category: 'location', start: 15, end: 20, score: 0.98 },
    ]);
    const all = combineDetections(regex, model);
    expect(all.map((d) => [d.category, d.value])).toEqual([
      ['name', 'Rahul'],
      ['location', 'Kochi'],
      ['email', 'rahul@gmail.com'],
    ]);
  });

  it('lets a validated regex match win over an overlapping model guess', () => {
    const text = 'password: Hunter2!';
    const regex = detectPii(text);
    const model = nerToDetections(text, [{ category: 'name', start: 10, end: 16, score: 0.99 }]);
    expect(combineDetections(regex, model).map((d) => d.category)).toEqual(['password']);
  });

  it('prefers the longer span and the regex source when confidence is equal', () => {
    const text = 'my name is Rahul Menon';
    const regex = detectPii(text);
    const model = nerToDetections(text, [{ category: 'name', start: 11, end: 16, score: 0.99 }]);
    const [only, ...rest] = combineDetections(regex, model);
    expect(rest).toEqual([]);
    expect(only?.value).toBe('Rahul Menon');
    expect(only?.detector).toBe('my_name_is');
  });

  it('keeps an address instead of the place name inside it', () => {
    const text = 'Address: 12 MG Road, Kochi, Kerala 682001';
    const regex = detectPii(text);
    const model = nerToDetections(text, [{ category: 'location', start: 20, end: 25, score: 0.99 }]);
    expect(combineDetections(regex, model).map((d) => d.category)).toEqual(['address']);
  });

  it('drops categories that are not enabled', () => {
    const text = 'Rahul lives in Kochi';
    const model = nerToDetections(text, [
      { category: 'name', start: 0, end: 5, score: 0.99 },
      { category: 'location', start: 15, end: 20, score: 0.99 },
    ]);
    const enabled = new Set<PiiCategory>(['location']);
    expect(combineDetections([], model, enabled).map((d) => d.category)).toEqual(['location']);
  });
});