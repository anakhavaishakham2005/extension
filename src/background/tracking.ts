import { dailyRepository } from '../db/dailyRepository';
import { dateSpanDays } from '../shared/aggregate';
import { debug } from '../shared/logger';
import { PLATFORMS, type Platform } from '../shared/platform';
import type { Settings } from '../shared/settings';
import { buildTodaySnapshot, type DailyRecord, type TodaySnapshot } from '../shared/stats';
import { getSettings } from '../settings/settingsService';
import { localDateKey } from '../tracking/time';
import { TrackingEngine } from '../tracking/trackingEngine';
import { chromeSessionStore, getActiveTabId, getTabPlatform, IDLE_SECONDS } from './browserEnv';
import { mappingApi } from './mapping';
import { isPopupOpen, registerPopupPresence } from './popupPresence';
import { sessionRegistry } from './sessions';

const HEARTBEAT_ALARM = 'tracking-heartbeat';
const MAX_RANGE_DAYS = 400;

const engine = new TrackingEngine({
  now: () => Date.now(),
  sessions: sessionRegistry,
  kv: chromeSessionStore,
  daily: dailyRepository,
  getActiveTabId: () => getActiveTabId({ ignoreFocus: isPopupOpen() }),
  getTabPlatform,
  // When a tab's session ends (tab closed, navigated away, platform switched or disabled),
  // its temporary placeholder mapping is deleted with it.
  onSessionEnded: (tabId, session) => mappingApi.clearSession(tabId, session.sessionId),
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

  getRange: (from: string, to: string): Promise<DailyRecord[]> =>
    serialize(async () => {
      if (to < from || dateSpanDays(from, to) > MAX_RANGE_DAYS) throw new Error('range');
      await engine.reconcile();
      return dailyRepository.getRange(from, to);
    }),

  settingsChanged: (settings: Settings): Promise<void> =>
    serialize(async () => {
      for (const platform of PLATFORMS) {
        if (!settings.enabledPlatforms[platform]) await engine.endPlatform(platform);
      }
    }),
};

async function init(): Promise<void> {
  chrome.idle?.setDetectionInterval(IDLE_SECONDS);
  if (!(await chrome.alarms.get(HEARTBEAT_ALARM))) {
    await chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
  }
  const tabs = await chrome.tabs.query({});
  const open = new Set(tabs.flatMap((tab) => (tab.id === undefined ? [] : [tab.id])));
  await serialize(async () => {
    await engine.prune(open);
    await mappingApi.sweep(); // delete mappings that no longer belong to a live session
    await engine.reconcile();
  });
}

/** A missing API (for example a permission that did not load) skips only that listener. */
function safely(name: string, register: () => void): void {
  try {
    register();
  } catch {
    debug('listener-unavailable', { name });
  }
}

/** Must be called synchronously at service worker start. */
export function registerTrackingListeners(): void {
  const reconcile = (): void => fireAndForget(() => engine.reconcile());

  safely('tabs.onActivated', () => chrome.tabs.onActivated.addListener(reconcile));
  safely('windows.onFocusChanged', () => chrome.windows.onFocusChanged.addListener(reconcile));
  safely('idle.onStateChanged', () => chrome.idle.onStateChanged.addListener(reconcile));
  safely('alarms.onAlarm', () =>
    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === HEARTBEAT_ALARM) reconcile();
    }),
  );
  safely('tabs.onRemoved', () =>
    chrome.tabs.onRemoved.addListener((tabId) => fireAndForget(() => engine.endSession(tabId))),
  );
  safely('tabs.onUpdated', () =>
    chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
      if (changeInfo.status === undefined && changeInfo.url === undefined) return;
      fireAndForget(() => engine.validateTab(tabId));
    }),
  );
  safely('popupPresence', () => registerPopupPresence(reconcile));

  init().catch(() => debug('tracking-error'));
}