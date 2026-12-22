import type { DetectorDef } from '../types';
import { credentialDetectors } from './credentials';
import { financialDetectors } from './financial';
import { healthDetectors } from './health';
import { indianDetectors } from './indian';
import { internationalDetectors } from './international';
import { personalDetectors } from './personal';

/** Registry order is the tie-break order: more specific detectors come first. */
export const DETECTORS: readonly DetectorDef[] = [
  ...credentialDetectors,
  ...indianDetectors,
  ...healthDetectors,
  ...financialDetectors,
  ...personalDetectors,
  ...internationalDetectors,
];