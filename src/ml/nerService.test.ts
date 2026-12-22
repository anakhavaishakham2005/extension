import { describe, expect, it, vi } from 'vitest';
import { NerService, type LoadedModel, type ModelLoader } from './nerService';
import type { RawToken } from './nerPostprocess';

function fakeLoader(tokensFor: (text: string) => RawToken[] = () => []) {
  const run = vi.fn(async (text: string) => tokensFor(text));
  const dispose = vi.fn(async () => undefined);
  const model: LoadedModel = { run, dispose };
  const load = vi.fn(async () => model);
  const loader: ModelLoader = { load };
  return { loader, load, run, dispose };
}

const never = (): boolean => false;

describe('NerService', () => {
  it('loads lazily, once, and returns entities with text offsets', async () => {
    const f = fakeLoader((t) => (t.includes('Rahul') ? [{ word: 'Rahul', entity_group: 'PER', score: 0.99 }] : []));
    const service = new NerService({ loader: f.loader });
    expect(f.load).not.toHaveBeenCalled();

    const [a, b] = await Promise.all([service.detect('Hello Rahul', never), service.detect('Hello Rahul', never)]);
    expect(f.load).toHaveBeenCalledTimes(1);
    expect(a.entities).toEqual([{ category: 'name', start: 6, end: 11, score: 0.99 }]);
    expect(b.available).toBe(true);
    expect(service.info().state).toBe('ready');
  });

  it('reports unavailable after a failed load and retries only after the cool-down', async () => {
    let now = 1000;
    const load = vi.fn().mockRejectedValueOnce(new Error('files not found')).mockResolvedValue({
      run: async () => [],
      dispose: async () => undefined,
    });
    const service = new NerService({ loader: { load }, now: () => now, retryAfterMs: 5000 });

    expect((await service.detect('some text here', never)).reason).toBe('loading_failed');
    expect(service.info()).toMatchObject({ state: 'error', error: 'files not found' });

    expect((await service.detect('some text here', never)).reason).toBe('cooldown');
    expect(load).toHaveBeenCalledTimes(1);

    now += 6000;
    expect((await service.detect('some text here', never)).available).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('stops early when the request becomes stale', async () => {
    const f = fakeLoader();
    const service = new NerService({ loader: f.loader, chunkChars: 100 });
    const text = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');

    let calls = 0;
    const result = await service.detect(text, () => {
      calls += 1;
      return calls > 2; // stale from the third check on
    });
    expect(result.stale).toBe(true);
    expect(f.run).toHaveBeenCalledTimes(2);
  });

  it('flags text that needs more chunks than allowed', async () => {
    const f = fakeLoader();
    const service = new NerService({ loader: f.loader, chunkChars: 100, maxChunks: 2 });
    const text = Array.from({ length: 100 }, (_, i) => `word${i}`).join(' ');
    const result = await service.detect(text, never);
    expect(result.truncated).toBe(true);
    expect(f.run).toHaveBeenCalledTimes(2);
  });

  it('reports a fixed reason when inference fails, without leaking the text', async () => {
    const load = vi.fn(async () => ({
      run: async (text: string): Promise<RawToken[]> => {
        throw new Error(`failed on ${text}`);
      },
      dispose: async () => undefined,
    }));
    const service = new NerService({ loader: { load } });
    const result = await service.detect('secret text here', never);
    expect(result).toMatchObject({ available: false, reason: 'inference_error', entities: [] });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('unloads after being idle and loads again on the next use', async () => {
    let now = 0;
    const f = fakeLoader();
    const service = new NerService({ loader: f.loader, now: () => now });
    await service.detect('hello there', never);

    now = 5000;
    expect(await service.unloadIfIdle(10_000)).toBe(false);
    now = 20_000;
    expect(await service.unloadIfIdle(10_000)).toBe(true);
    expect(f.dispose).toHaveBeenCalledTimes(1);
    expect(service.info().state).toBe('not_loaded');

    await service.detect('hello again', never);
    expect(f.load).toHaveBeenCalledTimes(2);
  });
});