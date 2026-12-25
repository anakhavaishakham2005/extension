import { sendRequest } from '../shared/client';
import { debug } from '../shared/logger';
import { detectPlatform, type Platform } from '../shared/platform';
import { SettingsSchema } from '../shared/settings';
import { AdapterRuntime } from './adapterRuntime';
import { getAdapter } from './adapters/registry';
import { PromptGuard } from './prompt/promptGuard';
import { createConfirmDialog } from './ui/confirmDialog';

let runtime: AdapterRuntime | null = null;
let guard: PromptGuard | null = null;
let inputLogTimer: number | undefined;

function createRuntime(platform: Platform): { runtime: AdapterRuntime; guard: PromptGuard } {
  const adapter = getAdapter(platform);
  const promptGuard = new PromptGuard({
    readText: () => {
      const input = adapter.findInput();
      return input ? adapter.readInputText(input) : null;
    },
    send: sendRequest,
    dialog: createConfirmDialog(),
  });

  const adapterRuntime = new AdapterRuntime(adapter, {
    onInputBound: (input) => debug('input-bound', { tag: input.tagName }),
    onInputText: (text) => {
      promptGuard.notifyInput();
      // Debug only: the length is logged, never the text.
      window.clearTimeout(inputLogTimer);
      inputLogTimer = window.setTimeout(() => debug('input', { length: text.length }), 500);
    },
    onPromptSubmitted: () => {
      void sendRequest<'PROMPT_SUBMITTED'>({
        type: 'PROMPT_SUBMITTED',
        eventId: crypto.randomUUID(),
      }).then((reply) => debug('prompt-submitted', { counted: reply.ok && reply.data.counted }));
    },
    onResponse: (update) => {
      if (update.complete) debug('response-complete', { length: update.text.length, live: update.live });
    },
    onStatusChange: (status) => debug('status', { ...status }),
  });
  return { runtime: adapterRuntime, guard: promptGuard };
}

function apply(platform: Platform, enabled: boolean): void {
  if (enabled && runtime === null) {
    const created = createRuntime(platform);
    runtime = created.runtime;
    guard = created.guard;
    runtime.start();
    debug('adapter-started', { platform });
    void sendRequest<'TAB_HELLO'>({ type: 'TAB_HELLO', platform }).then((reply) =>
      debug('session', { registered: reply.ok && reply.data.sessionId !== null }),
    );
  } else if (!enabled && runtime !== null) {
    runtime.stop();
    guard?.stop();
    runtime = null;
    guard = null;
    debug('adapter-stopped', { platform });
  }
}

async function main(): Promise<void> {
  const platform = detectPlatform(window.location.href);
  if (!platform) return;

  const reply = await sendRequest<'GET_SETTINGS'>({ type: 'GET_SETTINGS' });
  apply(platform, reply.ok ? reply.data.enabledPlatforms[platform] : true);

  // Dashboard changes arrive through storage, so toggles apply live without a reload.
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes['settings'];
    if (area !== 'local' || !change) return;
    const parsed = SettingsSchema.safeParse(change.newValue);
    if (parsed.success) apply(platform, parsed.data.enabledPlatforms[platform]);
  });
}

void main();