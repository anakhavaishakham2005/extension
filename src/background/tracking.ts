import { dailyRepository } from '../db/dailyRepository';
import { debug } from '../shared/logger';
import { PLATFORMS, type Platform } from '../shared/platform';
import type { Settings } from '../shared/settings';
import { buildTodaySnapshot, type TodaySnapshot } from '../shared/stats';
import { getSettings } from '../settings/settingsService';
import { SessionRegistry } from '../tracking/sessionRegistry';
import { localDateKey } from '../tracking/time';
import { TrackingEngine } from '../tracking/trackingEngine';
import { chromeSessionStore, getActiveTabId, getTabPlatform, IDLE_SECONDS } from './browserEnv';

const HEARTBEAT_ALARM = 'tracking-heartbeat';

const engine = new TrackingEngine({
  now: () => Date.now(),
  sessions: new SessionRegistry(chromeSessionStore, () => crypto.randomUUID(), () => Date.now()),
  kv: chromeSessionStore,
  daily: dailyRepository,
  getActiveTabId,
  getTabPlatform,
});

// All tracking state changes run one at a time.
let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function fireAndForget(task: () => Promise<unknown>): void {
  serialize(task).catch(() => debug('tracking-error'));
}

export const trackingApi = {
  /** Registers the tab's session. Returns null when the platform is disabled. */
  tabHello: (tabId: number, platform: Platform): Promise<string | null> =>
    serialize(async () => {
      const settings = await getSettings();
      if (!settings.enabledPlatforms[platform]) return null;
      return (await engine.tabHello(tabId, platform)).sessionId;
    }),

  promptSubmitted: (tabId: number, platform: Platform, eventId: string): Promise<boolean> =>
    serialize(async () => {
      const settings = await getSettings();
      if (!settings.enabledPlatforms[platform]) return false;
      await engine.tabHello(tabId, platform); // no-op when the session already exists
      return engine.recordPrompt(tabId, eventId);
    }),

  getToday: (): Promise<TodaySnapshot> =>
    serialize(async () => {
      await engine.reconcile(); // credit time up to now
      const date = localDateKey(Date.now());
      const records = await dailyRepository.getDay(date);
      return buildTodaySnapshot(date, records, await engine.getActivePlatform());
    }),

  settingsChanged: (settings: Settings): Promise<void> =>
    serialize(async () => {
      for (const platform of PLATFORMS) {
        if (!settings.enabledPlatforms[platform]) await engine.endPlatform(platform);
      }
    }),
};

async function init(): Promise<void> {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
  if (!(await chrome.alarms.get(HEARTBEAT_ALARM))) {
    await chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
  }
  const tabs = await chrome.tabs.query({});
  const open = new Set(tabs.flatMap((tab) => (tab.id === undefined ? [] : [tab.id])));
  await serialize(async () => {
    await engine.prune(open);
    await engine.reconcile();
  });
}

/** Must be called synchronously at service worker start. */
export function registerTrackingListeners(): void {
  const reconcile = (): void => fireAndForget(() => engine.reconcile());

  chrome.tabs.onActivated.addListener(reconcile);
  chrome.windows.onFocusChanged.addListener(reconcile);
  chrome.idle.onStateChanged.addListener(reconcile);
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === HEARTBEAT_ALARM) reconcile();
  });
  chrome.tabs.onRemoved.addListener((tabId) => fireAndForget(() => engine.endSession(tabId)));
  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === undefined && changeInfo.url === undefined) return;
    fireAndForget(() => engine.validateTab(tabId));
  });

  init().catch(() => debug('tracking-error'));
}