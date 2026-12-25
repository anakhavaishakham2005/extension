import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '../test/memory';
import type { KeyValueStore } from '../tracking/types';
import { MappingManager, type SessionScope } from './mappingManager';

const scope: SessionScope = { tabId: 1, sessionId: 's1', platform: 'chatgpt' };

function make() {
  const base = createMemoryStore();
  const writes: string[] = [];
  const kv: KeyValueStore = {
    get: (key) => base.get(key),
    set: async (key, value) => {
      writes.push(key);
      await base.set(key, value);
    },
    remove: (key) => base.remove(key),
  };
  return { manager: new MappingManager(kv, () => 1000), writes };
}

describe('preview', () => {
  it('shows the placeholders assign would give, without storing anything', async () => {
    const { manager, writes } = make();
    const items = [
      { category: 'name' as const, value: 'Rahul' },
      { category: 'email' as const, value: 'rahul@gmail.com' },
      { category: 'name' as const, value: 'rahul' },
    ];
    expect(await manager.preview(scope, items)).toEqual(['[name_1]', '[email_1]', '[name_1]']);
    expect(writes).toEqual([]);
    expect(await manager.summary()).toEqual([]);

    expect(await manager.assign(scope, items)).toEqual(['[name_1]', '[email_1]', '[name_1]']);
  });

  it('reuses placeholders that already exist and continues the numbering', async () => {
    const { manager } = make();
    await manager.assign(scope, [{ category: 'name', value: 'Rahul' }]);
    expect(
      await manager.preview(scope, [
        { category: 'name', value: 'Priya' },
        { category: 'name', value: 'Rahul' },
      ]),
    ).toEqual(['[name_2]', '[name_1]']);
    // The preview did not use up the number.
    expect(await manager.assign(scope, [{ category: 'name', value: 'Anita' }])).toEqual(['[name_2]']);
  });

  it('returns null for values that cannot be mapped', async () => {
    const { manager } = make();
    expect(await manager.preview(scope, [{ category: 'name', value: '  ' }])).toEqual([null]);
  });
});