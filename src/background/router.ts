import {
  RequestSchema,
  type AppRequest,
  type Broadcast,
  type Reply,
  type RequestType,
} from '../shared/messages';
import { getSettings, saveSettings } from '../settings/settingsService';
import { openDashboard } from './dashboard';

function broadcast(message: Broadcast): void {
  // Fails harmlessly when no extension page is open.
  chrome.runtime.sendMessage(message).catch(() => undefined);
}

/** Validates and handles one request. Never throws and never echoes message contents in errors. */
export async function handleRequest(raw: unknown): Promise<Reply<RequestType>> {
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'Invalid message' };
  const request: AppRequest = parsed.data;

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
        broadcast({ type: 'SETTINGS_UPDATED', settings: saved });
        return { ok: true, data: saved };
      }
    }
  } catch {
    return { ok: false, error: 'Request failed' };
  }
}