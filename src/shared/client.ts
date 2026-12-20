import {
  BroadcastSchema,
  type AppRequest,
  type Broadcast,
  type Reply,
  type RequestType,
} from './messages';

function isReply(value: unknown): value is { ok: boolean } {
  return typeof value === 'object' && value !== null && 'ok' in value && typeof value.ok === 'boolean';
}

/** Sends a typed request to the service worker. Never throws. */
export async function sendRequest<T extends RequestType>(
  request: Extract<AppRequest, { type: T }>,
): Promise<Reply<T>> {
  try {
    const reply: unknown = await chrome.runtime.sendMessage(request);
    if (isReply(reply)) return reply as Reply<T>;
    return { ok: false, error: 'Invalid reply' };
  } catch {
    return { ok: false, error: 'Extension unreachable' };
  }
}

/** Subscribes to validated broadcasts from the service worker. Returns an unsubscribe function. */
export function onBroadcast(handler: (broadcast: Broadcast) => void): () => void {
  const listener = (message: unknown): void => {
    const parsed = BroadcastSchema.safeParse(message);
    if (parsed.success) handler(parsed.data);
  };
  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}