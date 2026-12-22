import type { ModelStatus, NerResult, OffscreenRequest } from '../shared/ml';

const OFFSCREEN_PATH = 'src/ml/offscreen.html';

let creating: Promise<void> | null = null;

async function ensureOffscreenDocument(): Promise<void> {
  const url = chrome.runtime.getURL(OFFSCREEN_PATH);
  const existing = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [url],
  });
  if (existing.length > 0) return;

  creating ??= chrome.offscreen
    .createDocument({
      url: OFFSCREEN_PATH,
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: 'Runs a local machine-learning model (WebAssembly) that finds names and places in prompts.',
    })
    .finally(() => {
      creating = null;
    });
  await creating;
}

interface Reply {
  ok: boolean;
  data?: unknown;
}

function isReply(value: unknown): value is Reply {
  return typeof value === 'object' && value !== null && 'ok' in value && typeof value.ok === 'boolean';
}

async function call(request: OffscreenRequest): Promise<unknown> {
  await ensureOffscreenDocument();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const reply: unknown = await chrome.runtime.sendMessage(request);
      if (isReply(reply) && reply.ok) return reply.data;
      throw new Error('Model request failed');
    } catch (error) {
      // The page may still be starting; try once more.
      if (attempt === 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  throw new Error('Model request failed');
}

const UNAVAILABLE: NerResult = {
  available: false,
  reason: 'loading_failed',
  stale: false,
  truncated: false,
  entities: [],
};

/** Talks to the offscreen document that hosts the local model. */
export const mlApi = {
  status: async (): Promise<ModelStatus> => (await call({ target: 'offscreen', op: 'status' })) as ModelStatus,
  load: async (): Promise<ModelStatus> => (await call({ target: 'offscreen', op: 'load' })) as ModelStatus,
  unload: async (): Promise<ModelStatus> => (await call({ target: 'offscreen', op: 'unload' })) as ModelStatus,

  /** Never throws: when the model cannot be used the result says so and callers keep the regex results. */
  async detect(text: string, requestKey: string, requestId: number): Promise<NerResult> {
    try {
      return (await call({ target: 'offscreen', op: 'detect', text, requestKey, requestId })) as NerResult;
    } catch {
      return UNAVAILABLE;
    }
  },
};