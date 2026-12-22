import { describe, expect, it, vi } from 'vitest';
import type { ModelFileStatus, ModelStatus, NerResult } from '../shared/ml';
import { createController } from './controller';
import { NerService, type LoadedModel, type ModelLoader } from './nerService';

const OK_FILES: ModelFileStatus[] = [
  { path: 'config.json', state: 'ok', bytes: 800 },
  { path: 'onnx/model_quantized.onnx', state: 'ok', bytes: 109_000_000 },
];
const MISSING_FILES: ModelFileStatus[] = [
  { path: 'config.json', state: 'missing', bytes: null },
  { path: 'onnx/model_quantized.onnx', state: 'missing', bytes: null },
];

function setup(options: { files?: ModelFileStatus[]; loadFails?: boolean } = {}) {
  const model: LoadedModel = {
    run: vi.fn(async (text: string) =>
      text.includes('Rahul') ? [{ word: 'Rahul', entity_group: 'PER', score: 0.99 }] : [],
    ),
    dispose: async () => undefined,
  };
  const loader: ModelLoader = {
    load: async () => {
      if (options.loadFails) throw new Error('boom');
      return model;
    },
  };
  const service = new NerService({ loader, chunkChars: 100 });
  const controller = createController({
    service,
    checkFiles: async () => options.files ?? OK_FILES,
    runtimeVersion: '4.test',
  });
  return { controller, model };
}

const target = 'offscreen' as const;

describe('createController', () => {
  it('reports missing files, then not loaded, then ready', async () => {
    const missing = setup({ files: MISSING_FILES });
    const first = await missing.controller.handle({ target, op: 'status' });
    expect(first.ok && (first.data as ModelStatus).state).toBe('files_missing');

    const present = setup();
    const before = await present.controller.handle({ target, op: 'status' });
    expect(before.ok && (before.data as ModelStatus).state).toBe('not_loaded');

    const loaded = await present.controller.handle({ target, op: 'load' });
    expect(loaded.ok && (loaded.data as ModelStatus)).toMatchObject({
      state: 'ready',
      runtimeVersion: '4.test',
      storageBytes: 109_000_800,
    });

    const unloaded = await present.controller.handle({ target, op: 'unload' });
    expect(unloaded.ok && (unloaded.data as ModelStatus).state).toBe('not_loaded');
  });

  it('shows a loading error in the status', async () => {
    const { controller } = setup({ loadFails: true });
    const reply = await controller.handle({ target, op: 'load' });
    expect(reply.ok && (reply.data as ModelStatus)).toMatchObject({ state: 'error', error: 'boom' });
  });

  it('detects entities when the model is available', async () => {
    const { controller } = setup();
    const reply = await controller.handle({ target, op: 'detect', text: 'Hi Rahul', requestKey: 'k', requestId: 1 });
    expect(reply.ok && (reply.data as NerResult).entities).toEqual([
      { category: 'name', start: 3, end: 8, score: 0.99 },
    ]);
  });

  it('says files are missing when loading fails because the files are not there', async () => {
    const { controller } = setup({ files: MISSING_FILES, loadFails: true });
    const reply = await controller.handle({ target, op: 'detect', text: 'Hi Rahul', requestKey: 'k', requestId: 1 });
    expect(reply.ok && (reply.data as NerResult)).toMatchObject({ available: false, reason: 'files_missing' });
  });

  it('marks an older request stale when a newer one for the same key arrives', async () => {
    const { controller } = setup();
    const text = Array.from({ length: 40 }, (_, i) => `Rahul${i}`).join(' ');
    const older = controller.handle({ target, op: 'detect', text, requestKey: 'k', requestId: 1 });
    const newer = controller.handle({ target, op: 'detect', text: 'Hi Rahul', requestKey: 'k', requestId: 2 });

    const [a, b] = await Promise.all([older, newer]);
    expect(a.ok && (a.data as NerResult).stale).toBe(true);
    expect(b.ok && (b.data as NerResult).stale).toBe(false);
  });

  it('does not let different keys cancel each other', async () => {
    const { controller } = setup();
    const [a, b] = await Promise.all([
      controller.handle({ target, op: 'detect', text: 'Hi Rahul', requestKey: 'tab1:x', requestId: 1 }),
      controller.handle({ target, op: 'detect', text: 'Hi Rahul', requestKey: 'tab2:x', requestId: 1 }),
    ]);
    expect(a.ok && (a.data as NerResult).stale).toBe(false);
    expect(b.ok && (b.data as NerResult).stale).toBe(false);
  });
});