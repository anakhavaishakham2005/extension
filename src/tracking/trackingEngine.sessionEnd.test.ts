import { describe, expect, it, vi } from 'vitest';
import type { Platform } from '../shared/platform';
import { createMemoryDaily, createMemoryStore } from '../test/memory';
import { SessionRegistry } from './sessionRegistry';
import { TrackingEngine } from './trackingEngine';
import type { TabSession } from './types';

function setup(hook?: (tabId: number, session: TabSession) => Promise<void>) {
  const kv = createMemoryStore();
  const ended = vi.fn(hook ?? (async () => undefined));
  let counter = 0;
  const env = { platforms: new Map<number, Platform | null>() };
  const engine = new TrackingEngine({
    now: () => 1000,
    sessions: new SessionRegistry(kv, () => `s${++counter}`, () => 1000),
    kv,
    daily: createMemoryDaily(),
    getActiveTabId: async () => null,
    getTabPlatform: async (id) => env.platforms.get(id) ?? null,
    onSessionEnded: ended,
  });
  return { engine, ended, env };
}

describe('onSessionEnded', () => {
  it('runs when a tab is closed, with the ended session', async () => {
    const { engine, ended } = setup();
    const session = await engine.tabHello(1, 'chatgpt');
    await engine.endSession(1);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith(1, session);
  });

  it('does not run for tabs without a session', async () => {
    const { engine, ended } = setup();
    await engine.endSession(42);
    expect(ended).not.toHaveBeenCalled();
  });

  it('runs for the old session when a tab switches platform', async () => {
    const { engine, ended } = setup();
    const first = await engine.tabHello(1, 'claude');
    await engine.tabHello(1, 'gemini');
    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith(1, first);
  });

  it('runs for each session of a disabled platform and for tabs that no longer exist', async () => {
    const { engine, ended } = setup();
    await engine.tabHello(1, 'claude');
    await engine.tabHello(2, 'chatgpt');
    await engine.tabHello(3, 'claude');

    await engine.endPlatform('claude');
    expect(ended.mock.calls.map((c) => c[0]).sort()).toEqual([1, 3]);

    await engine.prune(new Set<number>());
    expect(ended.mock.calls.map((c) => c[0]).sort()).toEqual([1, 2, 3]);
  });

  it('runs when the tab navigated away from the platform', async () => {
    const { engine, ended, env } = setup();
    await engine.tabHello(1, 'claude');
    env.platforms.set(1, null);
    await engine.validateTab(1);
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('still ends the session when the cleanup hook fails', async () => {
    const { engine } = setup(async () => {
      throw new Error('storage problem');
    });
    await engine.tabHello(1, 'chatgpt');
    await expect(engine.endSession(1)).resolves.toBeUndefined();
    expect(await engine.recordPrompt(1, 'x')).toBe(false); // session is gone
  });
});