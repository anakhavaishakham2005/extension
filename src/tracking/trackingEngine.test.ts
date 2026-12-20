import { describe, expect, it } from 'vitest';
import type { Platform } from '../shared/platform';
import { createMemoryDaily, createMemoryStore } from '../test/memory';
import { SessionRegistry } from './sessionRegistry';
import { TrackingEngine } from './trackingEngine';

const DAY = '2026-01-05';

function harness() {
  const kv = createMemoryStore();
  const daily = createMemoryDaily();
  const clock = { t: new Date(2026, 0, 5, 10, 0, 0).getTime() };
  const env = { activeTabId: null as number | null, platforms: new Map<number, Platform | null>() };
  let counter = 0;
  const make = (): TrackingEngine =>
    new TrackingEngine({
      now: () => clock.t,
      sessions: new SessionRegistry(kv, () => `s${++counter}`, () => clock.t),
      kv,
      daily,
      getActiveTabId: async () => env.activeTabId,
      getTabPlatform: async (id) => env.platforms.get(id) ?? null,
    });
  return { kv, daily, clock, env, make, engine: make() };
}

describe('TrackingEngine', () => {
  it('counts a session once per tab, even if the page reloads', async () => {
    const h = harness();
    await h.engine.tabHello(1, 'chatgpt');
    await h.engine.tabHello(1, 'chatgpt');
    expect(h.daily.get(DAY, 'chatgpt').sessions).toBe(1);
  });

  it('credits time to the focused AI tab', async () => {
    const h = harness();
    h.env.activeTabId = 1;
    await h.engine.tabHello(1, 'claude');
    h.clock.t += 60_000;
    await h.engine.reconcile();
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(60_000);
  });

  it('stops counting when focus or activity is lost', async () => {
    const h = harness();
    h.env.activeTabId = 1;
    await h.engine.tabHello(1, 'claude');
    h.clock.t += 30_000;
    h.env.activeTabId = null;
    await h.engine.reconcile();
    h.clock.t += 100_000;
    await h.engine.reconcile();
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(30_000);
  });

  it('does not count background tabs and switches between platforms', async () => {
    const h = harness();
    h.env.activeTabId = 1;
    await h.engine.tabHello(1, 'chatgpt');
    await h.engine.tabHello(2, 'claude');
    h.clock.t += 10_000;
    h.env.activeTabId = 2;
    await h.engine.reconcile();
    h.clock.t += 20_000;
    await h.engine.reconcile();
    expect(h.daily.get(DAY, 'chatgpt').activeMs).toBe(10_000);
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(20_000);
  });

  it('does not credit a suspension gap, then resumes normally', async () => {
    const h = harness();
    h.env.activeTabId = 1;
    await h.engine.tabHello(1, 'claude');
    h.clock.t += 3_600_000;
    await h.engine.reconcile();
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(0);
    h.clock.t += 60_000;
    await h.engine.reconcile();
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(60_000);
  });

  it('credits up to tab close, then ends the session', async () => {
    const h = harness();
    h.env.activeTabId = 1;
    await h.engine.tabHello(1, 'claude');
    h.clock.t += 40_000;
    await h.engine.endSession(1);
    h.clock.t += 60_000;
    await h.engine.reconcile();
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(40_000);
    expect(await h.engine.getActivePlatform()).toBeNull();
  });

  it('splits time across midnight', async () => {
    const h = harness();
    h.clock.t = new Date(2026, 0, 5, 23, 59, 30).getTime();
    h.env.activeTabId = 1;
    await h.engine.tabHello(1, 'claude');
    h.clock.t += 90_000;
    await h.engine.reconcile();
    expect(h.daily.get('2026-01-05', 'claude').activeMs).toBe(30_000);
    expect(h.daily.get('2026-01-06', 'claude').activeMs).toBe(60_000);
  });

  it('counts each prompt event once and ignores unknown tabs', async () => {
    const h = harness();
    expect(await h.engine.recordPrompt(1, 'e1')).toBe(false);
    await h.engine.tabHello(1, 'gemini');
    expect(await h.engine.recordPrompt(1, 'e1')).toBe(true);
    expect(await h.engine.recordPrompt(1, 'e1')).toBe(false);
    expect(await h.engine.recordPrompt(1, 'e2')).toBe(true);
    expect(h.daily.get(DAY, 'gemini').prompts).toBe(2);
  });

  it('ends only the sessions of a disabled platform', async () => {
    const h = harness();
    await h.engine.tabHello(1, 'chatgpt');
    await h.engine.tabHello(2, 'claude');
    await h.engine.endPlatform('claude');
    expect(await h.engine.recordPrompt(2, 'x')).toBe(false);
    expect(await h.engine.recordPrompt(1, 'y')).toBe(true);
  });

  it('ends a session when the tab navigates away, and survives a service worker restart', async () => {
    const h = harness();
    h.env.activeTabId = 1;
    h.env.platforms.set(1, 'claude');
    await h.engine.tabHello(1, 'claude');

    h.clock.t += 60_000;
    const restarted = h.make(); // new instance, same stored state
    await restarted.reconcile();
    expect(h.daily.get(DAY, 'claude').activeMs).toBe(60_000);

    await restarted.validateTab(1);
    expect(await restarted.getActivePlatform()).toBe('claude');

    h.env.platforms.set(1, null);
    await restarted.validateTab(1);
    expect(await restarted.getActivePlatform()).toBeNull();
    expect(await restarted.recordPrompt(1, 'z')).toBe(false);
  });
});