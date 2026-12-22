import type { DetectorDef } from '../types';
import { cueDetector, minDigits } from './util';

const ID_VALUE = '[A-Za-z0-9/-]{4,20}';

const patientId = cueDetector({
  id: 'patient_id',
  category: 'patient_id',
  cue: '\\b(?:patient\\s*(?:id|no\\b\\.?|number\\b|uid)|uhid)',
  value: ID_VALUE,
  accept: minDigits(3),
});

const medicalRecord = cueDetector({
  id: 'medical_record',
  category: 'medical_record',
  cue: '\\b(?:medical\\s+record(?:\\s*(?:no\\b\\.?|number\\b|num\\b|#|id\\b))?|mrn|hospital\\s*(?:id|no\\b\\.?|number\\b)|(?:ip|op)\\s*(?:no\\b\\.?|number\\b))',
  value: ID_VALUE,
  accept: minDigits(3),
});

const prescription = cueDetector({
  id: 'prescription_id',
  category: 'prescription_id',
  cue: '\\b(?:prescription\\s*(?:id|no\\b\\.?|number\\b|#)|rx\\s*(?:no\\b\\.?|number\\b|#|id\\b))',
  value: ID_VALUE,
  accept: minDigits(3),
});

const healthInsurance = cueDetector({
  id: 'health_insurance',
  category: 'health_insurance',
  cue: '\\b(?:(?:health|medical)\\s+insurance\\s+(?:policy\\s+)?(?:id|no\\b\\.?|number\\b|card\\s*(?:no\\b\\.?|number\\b))|mediclaim\\s*(?:policy\\s*)?(?:id|no\\b\\.?|number\\b)|member\\s*id|tpa\\s*(?:id|no\\b\\.?)|ayushman\\s*(?:bharat)?\\s*(?:id|card|no\\b\\.?|number\\b)|pmjay\\s*(?:id|no\\b\\.?|number\\b)|cghs\\s*(?:id|card|no\\b\\.?|number\\b))',
  value: '[A-Za-z0-9/-]{6,20}',
  accept: minDigits(4),
});

export const healthDetectors: DetectorDef[] = [patientId, medicalRecord, prescription, healthInsurance];