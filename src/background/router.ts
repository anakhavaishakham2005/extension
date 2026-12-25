import {
  RequestSchema,
  type Broadcast,
  type Reply,
  type RequestType,
} from '../shared/messages';
import { getSettings, saveSettings } from '../settings/settingsService';
import type { Caller } from './caller';
import { openDashboard } from './dashboard';
import { mappingApi } from './mapping';
import { mlApi } from './ml';
import { trackingApi } from './tracking';

const ALLOWED: Record<RequestType, readonly Caller['kind'][]> = {
  PING: ['extension'],
  OPEN_DASHBOARD: ['extension'],
  GET_SETTINGS: ['extension', 'content'],
  SET_SETTINGS: ['extension'],
  GET_TODAY: ['extension'],
  GET_RANGE: ['extension'],
  TAB_HELLO: ['content'],
  PROMPT_SUBMITTED: ['content'],
  MODEL_STATUS: ['extension'],
  MODEL_LOAD: ['extension'],
  MODEL_UNLOAD: ['extension'],
  NER_DETECT: ['extension', 'content'],
  MAP_PREVIEW: ['content'],
  MAP_ASSIGN: ['content'],
  MAP_RESOLVE: ['content'],
  MAP_SUMMARY: ['extension'],
  MAP_CLEAR: ['extension'],
};

const FORBIDDEN = { ok: false, error: 'Forbidden' } as const;
const NO_SESSION = { ok: false, error: 'No active session' } as const;

function broadcast(message: Broadcast): void {
  // Fails harmlessly when no extension page is open.
  chrome.runtime.sendMessage(message).catch(() => undefined);
}

/** Validates, authorizes and handles one request. Never throws and never echoes message contents. */
export async function handleRequest(raw: unknown, caller: Caller | null): Promise<Reply<RequestType>> {
  if (caller === null) return FORBIDDEN;
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'Invalid message' };
  const request = parsed.data;
  if (!ALLOWED[request.type].includes(caller.kind)) return FORBIDDEN;

  try {
    switch (request.type) {
      case 'PING':
        return {
          ok: true,
          data: { version: chrome.runtime.getManifest().version, timestamp: Date.now() },
        };
      case 'OPEN_DASHBOARD':
        return { ok: true, data: { tabId: await openDashboard() } };
      case 'GET_SETTINGS':
        return { ok: true, data: await getSettings() };
      case 'SET_SETTINGS': {
        const saved = await saveSettings(request.settings);
        await trackingApi.settingsChanged(saved);
        broadcast({ type: 'SETTINGS_UPDATED', settings: saved });
        return { ok: true, data: saved };
      }
      case 'GET_TODAY':
        return { ok: true, data: await trackingApi.getToday() };
      case 'GET_RANGE':
        return { ok: true, data: { records: await trackingApi.getRange(request.from, request.to) } };
      case 'TAB_HELLO': {
        if (caller.kind !== 'content' || request.platform !== caller.platform) return FORBIDDEN;
        const sessionId = await trackingApi.tabHello(caller.tabId, caller.platform);
        return { ok: true, data: { sessionId } };
      }
      case 'PROMPT_SUBMITTED': {
        if (caller.kind !== 'content') return FORBIDDEN;
        const counted = await trackingApi.promptSubmitted(caller.tabId, caller.platform, request.eventId);
        return { ok: true, data: { counted } };
      }
      case 'MODEL_STATUS':
        return { ok: true, data: await mlApi.status() };
      case 'MODEL_LOAD':
        return { ok: true, data: await mlApi.load() };
      case 'MODEL_UNLOAD':
        return { ok: true, data: await mlApi.unload() };
      case 'NER_DETECT': {
        // Content scripts are keyed by their own tab so two tabs never cancel each other's requests.
        const key = caller.kind === 'content' ? `tab${caller.tabId}:${request.requestKey}` : request.requestKey;
        return { ok: true, data: await mlApi.detect(request.text, key, request.requestId) };
      }
      case 'MAP_PREVIEW': {
        if (caller.kind !== 'content') return FORBIDDEN;
        const placeholders = await mappingApi.preview(caller.tabId, caller.platform, request.items);
        return placeholders === null ? NO_SESSION : { ok: true, data: { placeholders } };
      }
      case 'MAP_ASSIGN': {
        if (caller.kind !== 'content') return FORBIDDEN;
        const placeholders = await mappingApi.assign(caller.tabId, caller.platform, request.items);
        return placeholders === null ? NO_SESSION : { ok: true, data: { placeholders } };
      }
      case 'MAP_RESOLVE': {
        if (caller.kind !== 'content') return FORBIDDEN;
        const values = await mappingApi.resolve(caller.tabId, caller.platform, request.placeholders);
        return values === null ? NO_SESSION : { ok: true, data: { values } };
      }
      case 'MAP_SUMMARY':
        return { ok: true, data: { sessions: await mappingApi.summary() } };
      case 'MAP_CLEAR':
        return { ok: true, data: { cleared: await mappingApi.clearAll() } };
    }
  } catch {
    return { ok: false, error: 'Request failed' };
  }
}