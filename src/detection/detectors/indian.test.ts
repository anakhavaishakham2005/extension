import { describe, expect, it } from 'vitest';
import { confidenceOf, find, summary } from '../../test/detect';

describe('Aadhaar', () => {
  it('reports a checksum-valid number as high with a cue and medium without', () => {
    expect(summary('My Aadhaar is 2341 2341 2346', 'aadhaar')).toEqual(['2341 2341 2346 (high)']);
    expect(summary('number 234123412346 here', 'aadhaar')).toEqual(['234123412346 (medium)']);
  });

  it('does not treat a digit pattern alone as an Aadhaar', () => {
    expect(find('ref 2341 2341 2345', 'aadhaar')).toEqual([]);
  });

  it('keeps a failed-checksum number only as low confidence when a cue is present', () => {
    expect(confidenceOf('aadhaar: 2341 2341 2345', 'aadhaar')).toBe('low');
  });

  it('ignores numbers starting with 0 or 1 and groups inside longer numbers', () => {
    expect(find('aadhaar 134123412346', 'aadhaar')).toEqual([]);
    expect(find('4111 1111 1111 1111', 'aadhaar')).toEqual([]);
  });
});

describe('PAN', () => {
  it('requires a valid holder-type letter', () => {
    expect(summary('PAN ABCPE1234F', 'pan')).toEqual(['ABCPE1234F (high)']);
    expect(find('ABCDE1234F', 'pan')).toEqual([]);
  });

  it('accepts lower case only next to a PAN cue', () => {
    expect(summary('my pan is abcpe1234f', 'pan')).toEqual(['abcpe1234f (medium)']);
    expect(find('abcpe1234f', 'pan')).toEqual([]);
  });
});

describe('other Indian identifiers', () => {
  it('detects voter ID with a cue and flags bare patterns as low', () => {
    expect(summary('voter id ABC1234567', 'voter_id')).toEqual(['ABC1234567 (high)']);
    expect(summary('code ABC1234567', 'voter_id')).toEqual(['ABC1234567 (low)']);
  });

  it('detects passports only next to the word passport', () => {
    expect(summary('passport no: J8369854', 'passport')).toEqual(['J8369854 (high)']);
    expect(find('J8369854', 'passport')).toEqual([]);
  });

  it('detects driving licence numbers with a valid state code', () => {
    expect(summary('DL-0420110149646', 'driving_licence')).toEqual(['DL-0420110149646 (medium)']);
    expect(confidenceOf('driving licence DL-0420110149646', 'driving_licence')).toBe('high');
    expect(find('ZZ-0420110149646', 'driving_licence')).toEqual([]);
  });

  it('detects ration card, UAN, PF account, ESIC and ABHA', () => {
    expect(summary('ration card no 1234567890', 'ration_card')).toEqual(['1234567890 (medium)']);
    expect(summary('UAN: 100123456789', 'uan')).toEqual(['100123456789 (high)']);
    expect(summary('PF MH/BAN/0012345/000/0001234', 'uan')).toEqual(['MH/BAN/0012345/000/0001234 (high)']);
    expect(summary('ESIC number 1234567890', 'esic')).toEqual(['1234567890 (high)']);
    expect(summary('ABHA 91-1234-5678-9012', 'abha')).toEqual(['91-1234-5678-9012 (high)']);
    expect(summary('abha address rahul.k@abdm', 'abha')).toEqual(['rahul.k@abdm (high)']);
  });
});

describe('GSTIN', () => {
  it('uses the checksum and the state code', () => {
    expect(summary('GSTIN 27AAPFU0939F1ZV', 'gstin')).toEqual(['27AAPFU0939F1ZV (high)']);
    expect(summary('27AAPFU0939F1ZA', 'gstin')).toEqual(['27AAPFU0939F1ZA (medium)']);
    expect(find('55AAPFU0939F1ZV', 'gstin')).toEqual([]);
  });
});