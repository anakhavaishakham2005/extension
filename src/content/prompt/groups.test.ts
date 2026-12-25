import { describe, expect, it } from 'vitest';
import { detectPii } from '../../detection/engine';
import { fingerprint } from './fingerprint';
import { groupDetections, groupSignature } from './groups';

describe('groupDetections', () => {
  it('folds repeated values together, ignoring case, and keeps every position', () => {
    const text = 'rahul@gmail.com and RAHUL@gmail.com, also meera@gmail.com';
    const groups = groupDetections(detectPii(text));
    expect(groups.map((g) => [g.category, g.count])).toEqual([
      ['email', 2],
      ['email', 1],
    ]);
    expect(groups[0]?.spans).toHaveLength(2);
    expect(groups[0]?.value).toBe('rahul@gmail.com');
    expect(groups.map((g) => g.id)).toEqual([0, 1]);
  });

  it('keeps the best confidence of a group', () => {
    const text = '9876543210 and again +91 98765 43210';
    const [group] = groupDetections(detectPii(text));
    expect(group?.count).toBe(2);
    expect(group?.confidence).toBe('high');
  });

  it('shows high-risk values partly hidden and shortens long ones', () => {
    const [card] = groupDetections(detectPii('card 4111 1111 1111 1111'));
    expect(card?.display).toBe('\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 1111');
    expect(card?.value).toBe('4111 1111 1111 1111');

    const long = `Address: ${'12 MG Road, Kochi, '.repeat(6)}Kerala 682001`;
    const [address] = groupDetections(detectPii(long));
    expect(address?.display.length).toBeLessThanOrEqual(61);
    expect(address?.display.endsWith('\u2026')).toBe(true);
  });
});

describe('groupSignature and fingerprint', () => {
  it('is the same for the same findings in any order and differs otherwise', () => {
    const a = groupDetections(detectPii('rahul@gmail.com 9876543210'));
    const b = groupDetections(detectPii('9876543210 and rahul@gmail.com'));
    const c = groupDetections(detectPii('meera@gmail.com 9876543210'));
    expect(groupSignature(a)).toBe(groupSignature(b));
    expect(groupSignature(a)).not.toBe(groupSignature(c));
  });

  it('does not contain the values', () => {
    const signature = groupSignature(groupDetections(detectPii('rahul@gmail.com')));
    expect(signature).not.toContain('rahul');
  });

  it('fingerprints text without revealing it', () => {
    expect(fingerprint('hello')).toBe(fingerprint('hello'));
    expect(fingerprint('hello')).not.toBe(fingerprint('hellp'));
    expect(fingerprint('secret text')).not.toContain('secret');
  });
});