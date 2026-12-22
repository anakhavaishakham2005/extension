import { describe, expect, it } from 'vitest';
import { find, summary } from '../../test/detect';

describe('healthcare identifiers', () => {
  it('detects patient IDs, medical record numbers and prescriptions', () => {
    expect(summary('Patient ID: PT-48291', 'patient_id')).toEqual(['PT-48291 (high)']);
    expect(summary('MRN 7788991', 'medical_record')).toEqual(['7788991 (high)']);
    expect(summary('prescription no RX445566', 'prescription_id')).toEqual(['RX445566 (high)']);
  });

  it('detects health insurance identifiers', () => {
    expect(summary('Ayushman Bharat ID 12345678901234', 'health_insurance')).toEqual(['12345678901234 (high)']);
  });

  it('ignores cue words without an identifier', () => {
    expect(find('patient id is required', 'patient_id')).toEqual([]);
  });
});