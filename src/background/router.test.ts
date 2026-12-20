import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../shared/settings';
import { handleRequest } from './router';

const sendMessage = vi.fn<(message: unknown) => Promise<void>>(() => Promise.resolve());

beforeEach(() => {
  const store: Record<string, unknown> = {};
  sendMessage.mockClear();
  vi.stubGlobal('chrome', {
    runtime: {
      getManifest: () => ({ version: '0.1.0' }),
      getURL: (path: string) => `chrome-extension://test/${path}`,
      sendMessage,
    },
    storage: {
      local: {
        get: async (key: string) => (key in store ? { [key]: store[key] } : {}),
        set: async (items: Record<string, unknown>) => {
          Object.assign(store, items);
        },
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('handleRequest', () => {
  it('answers PING with the manifest version', async () => {
    const reply = await handleRequest({ type: 'PING' });
    expect(reply.ok).toBe(true);
    if (reply.ok) expect(reply.data).toMatchObject({ version: '0.1.0' });
  });

  it('rejects invalid messages without echoing them', async () => {
    const reply = await handleRequest({ type: 'NOPE', secret: 'abc' });
    expect(reply).toEqual({ ok: false, error: 'Invalid message' });
  });

  it('returns default settings when nothing is stored', async () => {
    const reply = await handleRequest({ type: 'GET_SETTINGS' });
    expect(reply).toEqual({ ok: true, data: DEFAULT_SETTINGS });
  });

  it('persists settings and broadcasts the update', async () => {
    const next = { enabledPlatforms: { chatgpt: false, claude: true, gemini: true } };
    const saved = await handleRequest({ type: 'SET_SETTINGS', settings: next });
    expect(saved).toEqual({ ok: true, data: next });
    expect(sendMessage).toHaveBeenCalledWith({ type: 'SETTINGS_UPDATED', settings: next });

    const read = await handleRequest({ type: 'GET_SETTINGS' });
    expect(read).toEqual({ ok: true, data: next });
  });

  it('rejects malformed settings', async () => {
    const reply = await handleRequest({ type: 'SET_SETTINGS', settings: { enabledPlatforms: {} } });
    expect(reply.ok).toBe(false);
    expect(sendMessage).not.toHaveBeenCalled();
  });
});