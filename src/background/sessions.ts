import { SessionRegistry } from '../tracking/sessionRegistry';
import { chromeSessionStore } from './browserEnv';

/** The one registry of tab sessions, shared by tracking and the mapping service. */
export const sessionRegistry = new SessionRegistry(
  chromeSessionStore,
  () => crypto.randomUUID(),
  () => Date.now(),
);