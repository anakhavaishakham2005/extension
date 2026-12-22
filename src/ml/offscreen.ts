import { createController } from './controller';
import { checkModelFiles } from './modelFiles';
import { NerService } from './nerService';
import { createTransformersLoader } from './transformersLoader';
import { MODEL_DIR, OffscreenRequestSchema } from '../shared/ml';

/** The model is released after this long without use. */
const IDLE_UNLOAD_MS = 10 * 60 * 1000;

const loader = createTransformersLoader();
const service = new NerService({ loader });
const controller = createController({
  service,
  runtimeVersion: loader.runtimeVersion,
  checkFiles: () => checkModelFiles((url) => fetch(url), chrome.runtime.getURL(`${MODEL_DIR}/`)),
});

// Only the extension's own pages (service worker, popup) may talk to this page. Content scripts and
// the dashboard tab always carry `sender.tab`, so they are excluded.
function isTrustedSender(sender: chrome.runtime.MessageSender): boolean {
  return sender.id === chrome.runtime.id && sender.tab === undefined;
}

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (!isTrustedSender(sender)) return false;
  const parsed = OffscreenRequestSchema.safeParse(message);
  if (!parsed.success) return false; // other messages are meant for the service worker
  void controller.handle(parsed.data).then(sendResponse);
  return true;
});

setInterval(() => void controller.unloadIfIdle(IDLE_UNLOAD_MS), 60_000);