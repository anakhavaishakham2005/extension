import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelStatus, NerResult } from '../shared/ml';
import type { TodaySnapshot } from '../shared/stats';
import { DEFAULT_SETTINGS } from '../shared/settings';
import type { Caller } from './caller';
import { mappingApi } from './mapping';
import { mlApi } from './ml';
import { handleRequest } from './router';
import { trackingApi } from './tracking';

vi.mock('./tracking', () => ({
  trackingApi: {
    tabHello: vi.fn(),
    promptSubmitted: vi.fn(),
    getToday: vi.fn(),
    getRange: vi.fn(),
    settingsChanged: vi.fn(),
  },
}));

vi.mock('./mapping', () => ({
    mappingApi: { assign: vi.fn(), preview: vi.fn(), resolve: vi.fn(), summary: vi.fn(), clearAll: vi.fn(), clearSession: vi.fn(), sweep: vi.fn() },
}));

vi.mock('./ml', () => ({
  mlApi: { status: vi.fn(), load: vi.fn(), unload: vi.fn(), detect: vi.fn() },
}));

const EXT: Caller = { kind: 'extension' };
const CONTENT: Caller = { kind: 'content', tabId: 7, platform: 'claude' };
const FORBIDDEN = { ok: false, error: 'Forbidden' };

const sendMessage = vi.fn<(message: unknown) => Promise<void>>(() => Promise.resolve());

beforeEach(() => {
  const store: Record<string, unknown> = {};
  sendMessage.mockClear();
  vi.mocked(trackingApi.settingsChanged).mockResolvedValue(undefined);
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
  vi.clearAllMocks();
});

describe('handleRequest', () => {
  it('answers PING with the manifest version', async () => {
    const reply = await handleRequest({ type: 'PING' }, EXT);
    expect(reply.ok).toBe(true);
    if (reply.ok) expect(reply.data).toMatchObject({ version: '0.1.0' });
  });

  it('rejects invalid messages without echoing them', async () => {
    const reply = await handleRequest({ type: 'NOPE', secret: 'abc' }, EXT);
    expect(reply).toEqual({ ok: false, error: 'Invalid message' });
  });

  it('rejects untrusted callers', async () => {
    expect(await handleRequest({ type: 'PING' }, null)).toEqual(FORBIDDEN);
  });

  it('does not let content scripts change settings', async () => {
    const reply = await handleRequest({ type: 'SET_SETTINGS', settings: DEFAULT_SETTINGS }, CONTENT);
    expect(reply).toEqual(FORBIDDEN);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('returns default settings when nothing is stored', async () => {
    const reply = await handleRequest({ type: 'GET_SETTINGS' }, EXT);
    expect(reply).toEqual({ ok: true, data: DEFAULT_SETTINGS });
  });

  it('persists settings, informs tracking and broadcasts the update', async () => {
    const next = { ...DEFAULT_SETTINGS, enabledPlatforms: { chatgpt: false, claude: true, gemini: true } };
    const saved = await handleRequest({ type: 'SET_SETTINGS', settings: next }, EXT);
    expect(saved).toEqual({ ok: true, data: next });
    expect(trackingApi.settingsChanged).toHaveBeenCalledWith(next);
    expect(sendMessage).toHaveBeenCalledWith({ type: 'SETTINGS_UPDATED', settings: next });
    expect(await handleRequest({ type: 'GET_SETTINGS' }, EXT)).toEqual({ ok: true, data: next });
  });

  it('rejects malformed settings', async () => {
    const reply = await handleRequest({ type: 'SET_SETTINGS', settings: { enabledPlatforms: {} } }, EXT);
    expect(reply.ok).toBe(false);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('registers a session for a content script hello', async () => {
    vi.mocked(trackingApi.tabHello).mockResolvedValue('s1');
    const reply = await handleRequest({ type: 'TAB_HELLO', platform: 'claude' }, CONTENT);
    expect(reply).toEqual({ ok: true, data: { sessionId: 's1' } });
    expect(trackingApi.tabHello).toHaveBeenCalledWith(7, 'claude');
  });

  it('rejects a hello that claims another platform than the sender page', async () => {
    const reply = await handleRequest({ type: 'TAB_HELLO', platform: 'chatgpt' }, CONTENT);
    expect(reply).toEqual(FORBIDDEN);
    expect(trackingApi.tabHello).not.toHaveBeenCalled();
  });

  it('counts a submitted prompt from a content script', async () => {
    vi.mocked(trackingApi.promptSubmitted).mockResolvedValue(true);
    const reply = await handleRequest({ type: 'PROMPT_SUBMITTED', eventId: 'evt-1' }, CONTENT);
    expect(reply).toEqual({ ok: true, data: { counted: true } });
    expect(trackingApi.promptSubmitted).toHaveBeenCalledWith(7, 'claude', 'evt-1');
  });

  it('returns today statistics to extension pages only', async () => {
    const snapshot: TodaySnapshot = {
      date: '2026-01-05',
      platforms: {
        chatgpt: { activeMs: 0, prompts: 0, sessions: 0 },
        claude: { activeMs: 1000, prompts: 1, sessions: 1 },
        gemini: { activeMs: 0, prompts: 0, sessions: 0 },
      },
      activePlatform: 'claude',
    };
    vi.mocked(trackingApi.getToday).mockResolvedValue(snapshot);
    expect(await handleRequest({ type: 'GET_TODAY' }, EXT)).toEqual({ ok: true, data: snapshot });
    expect(await handleRequest({ type: 'GET_TODAY' }, CONTENT)).toEqual(FORBIDDEN);
  });

  it('returns range records to extension pages and rejects bad ranges', async () => {
    vi.mocked(trackingApi.getRange).mockResolvedValue([]);
    const request = { type: 'GET_RANGE', from: '2026-01-01', to: '2026-01-31' };
    expect(await handleRequest(request, EXT)).toEqual({ ok: true, data: { records: [] } });
    expect(trackingApi.getRange).toHaveBeenCalledWith('2026-01-01', '2026-01-31');
    expect(await handleRequest(request, CONTENT)).toEqual(FORBIDDEN);
    expect((await handleRequest({ ...request, from: 'bad' }, EXT)).ok).toBe(false);
  });
});

describe('model requests', () => {
  const status: ModelStatus = {
    state: 'ready',
    files: [],
    modelId: 'bert-base-NER',
    dtype: 'q8',
    device: 'wasm',
    runtimeVersion: '4.test',
    storageBytes: 0,
    loadMs: 1200,
    error: null,
  };
  const found: NerResult = {
    available: true,
    reason: 'ok',
    stale: false,
    truncated: false,
    entities: [{ category: 'name', start: 3, end: 8, score: 0.99 }],
  };

  it('lets only extension pages manage the model', async () => {
    vi.mocked(mlApi.status).mockResolvedValue(status);
    vi.mocked(mlApi.load).mockResolvedValue(status);
    vi.mocked(mlApi.unload).mockResolvedValue({ ...status, state: 'not_loaded' });

    expect(await handleRequest({ type: 'MODEL_STATUS' }, EXT)).toEqual({ ok: true, data: status });
    expect(await handleRequest({ type: 'MODEL_LOAD' }, EXT)).toEqual({ ok: true, data: status });
    expect((await handleRequest({ type: 'MODEL_UNLOAD' }, EXT)).ok).toBe(true);
    for (const type of ['MODEL_STATUS', 'MODEL_LOAD', 'MODEL_UNLOAD']) {
      expect(await handleRequest({ type }, CONTENT)).toEqual(FORBIDDEN);
    }
  });

  it('runs detection for extension pages with their own key', async () => {
    vi.mocked(mlApi.detect).mockResolvedValue(found);
    const request = { type: 'NER_DETECT', text: 'Hi Rahul', requestKey: 'playground', requestId: 4 };
    expect(await handleRequest(request, EXT)).toEqual({ ok: true, data: found });
    expect(mlApi.detect).toHaveBeenCalledWith('Hi Rahul', 'playground', 4);
  });

  it('keys content-script requests by tab so tabs cannot cancel each other', async () => {
    vi.mocked(mlApi.detect).mockResolvedValue(found);
    const request = { type: 'NER_DETECT', text: 'Hi Rahul', requestKey: 'prompt', requestId: 1 };
    await handleRequest(request, CONTENT);
    expect(mlApi.detect).toHaveBeenCalledWith('Hi Rahul', 'tab7:prompt', 1);
  });
});

describe('mapping requests', () => {
  const items = [{ category: 'name', value: 'Rahul' }];

  it('assigns placeholders for the calling tab only', async () => {
    vi.mocked(mappingApi.assign).mockResolvedValue(['[name_1]']);
    const reply = await handleRequest({ type: 'MAP_ASSIGN', items }, CONTENT);
    expect(reply).toEqual({ ok: true, data: { placeholders: ['[name_1]'] } });
    expect(mappingApi.assign).toHaveBeenCalledWith(7, 'claude', items);
    expect(await handleRequest({ type: 'MAP_ASSIGN', items }, EXT)).toEqual(FORBIDDEN);
  });
  
    it('previews placeholders for the calling tab only', async () => {
    vi.mocked(mappingApi.preview).mockResolvedValue(['[name_1]']);
    const reply = await handleRequest({ type: 'MAP_PREVIEW', items }, CONTENT);
    expect(reply).toEqual({ ok: true, data: { placeholders: ['[name_1]'] } });
    expect(mappingApi.preview).toHaveBeenCalledWith(7, 'claude', items);
    expect(await handleRequest({ type: 'MAP_PREVIEW', items }, EXT)).toEqual(FORBIDDEN);
    vi.mocked(mappingApi.preview).mockResolvedValue(null);
    expect(await handleRequest({ type: 'MAP_PREVIEW', items }, CONTENT)).toEqual({ ok: false, error: 'No active session' });
  });

  it('resolves placeholders for the calling tab only', async () => {
    vi.mocked(mappingApi.resolve).mockResolvedValue({ '[name_1]': 'Rahul' });
    const request = { type: 'MAP_RESOLVE', placeholders: ['[name_1]'] };
    expect(await handleRequest(request, CONTENT)).toEqual({ ok: true, data: { values: { '[name_1]': 'Rahul' } } });
    expect(mappingApi.resolve).toHaveBeenCalledWith(7, 'claude', ['[name_1]']);
    expect(await handleRequest(request, EXT)).toEqual(FORBIDDEN);
  });

  it('reports a missing session instead of guessing', async () => {
    vi.mocked(mappingApi.assign).mockResolvedValue(null);
    vi.mocked(mappingApi.resolve).mockResolvedValue(null);
    expect(await handleRequest({ type: 'MAP_ASSIGN', items }, CONTENT)).toEqual({ ok: false, error: 'No active session' });
    expect(await handleRequest({ type: 'MAP_RESOLVE', placeholders: ['[name_1]'] }, CONTENT)).toEqual({
      ok: false,
      error: 'No active session',
    });
  });

  it('lets only extension pages see the summary or clear mappings', async () => {
    vi.mocked(mappingApi.summary).mockResolvedValue([]);
    vi.mocked(mappingApi.clearAll).mockResolvedValue(2);
    expect(await handleRequest({ type: 'MAP_SUMMARY' }, EXT)).toEqual({ ok: true, data: { sessions: [] } });
    expect(await handleRequest({ type: 'MAP_CLEAR' }, EXT)).toEqual({ ok: true, data: { cleared: 2 } });
    expect(await handleRequest({ type: 'MAP_SUMMARY' }, CONTENT)).toEqual(FORBIDDEN);
    expect(await handleRequest({ type: 'MAP_CLEAR' }, CONTENT)).toEqual(FORBIDDEN);
  });
});