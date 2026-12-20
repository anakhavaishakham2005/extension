import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '../test/memory';
import { SessionRegistry } from './sessionRegistry';

function make() {
  const store = createMemoryStore();
  let n = 0;
  return { store, registry: new SessionRegistry(store, () => `s${++n}`, () => 1000) };
}

describe('SessionRegistry', () => {
  it('creates a session once per tab and platform', async () => {
    const { registry } = make();
    const first = await registry.ensure(1, 'claude');
    const second = await registry.ensure(1, 'claude');
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.session.sessionId).toBe(first.session.sessionId);
  });

  it('creates a new session when the tab switches platform', async () => {
    const { registry } = make();
    const first = await registry.ensure(1, 'claude');
    const second = await registry.ensure(1, 'gemini');
    expect(second.created).toBe(true);
    expect(second.session.sessionId).not.toBe(first.session.sessionId);
  });

  it('ends and lists sessions independently per tab', async () => {
    const { registry } = make();
    await registry.ensure(1, 'claude');
    await registry.ensure(2, 'chatgpt');
    await registry.end(1);
    expect(await registry.get(1)).toBeNull();
    expect((await registry.list()).map((e) => e.tabId)).toEqual([2]);
  });

  it('ignores corrupted stored data', async () => {
    const { store, registry } = make();
    await store.set('tabSessions', { '1': { nonsense: true } });
    expect(await registry.get(1)).toBeNull();
  });
});