import { describe, expect, it } from 'vitest';
import type { ModelFileSpec } from '../shared/ml';
import { allFilesOk, checkModelFiles } from './modelFiles';

const SPECS: ModelFileSpec[] = [
  { path: 'config.json', minBytes: 100 },
  { path: 'onnx/model.onnx', minBytes: 1000 },
  { path: 'tokenizer.json', minBytes: 100 },
];

describe('checkModelFiles', () => {
  it('classifies files as ok, too small or missing', async () => {
    const files = await checkModelFiles(
      async (url) => {
        if (url.endsWith('config.json')) return new Response(null, { status: 200, headers: { 'content-length': '500' } });
        if (url.endsWith('model.onnx')) return new Response(null, { status: 200, headers: { 'content-length': '300' } });
        return new Response(null, { status: 404 });
      },
      'chrome-extension://id/models/m/',
      SPECS,
    );
    expect(files).toEqual([
      { path: 'config.json', state: 'ok', bytes: 500 },
      { path: 'onnx/model.onnx', state: 'too_small', bytes: 300 },
      { path: 'tokenizer.json', state: 'missing', bytes: null },
    ]);
    expect(allFilesOk(files)).toBe(false);
  });

  it('treats a failed request as missing and accepts files without a length header', async () => {
    const files = await checkModelFiles(
      async (url) => {
        if (url.endsWith('config.json')) throw new TypeError('Failed to fetch');
        return new Response(null, { status: 200 });
      },
      'x/',
      SPECS,
    );
    expect(files.map((f) => f.state)).toEqual(['missing', 'ok', 'ok']);
    expect(files[1]?.bytes).toBeNull();
  });

  it('requests each file under the model folder', async () => {
    const urls: string[] = [];
    await checkModelFiles(
      async (url) => {
        urls.push(url);
        return new Response(null, { status: 200, headers: { 'content-length': '5000' } });
      },
      'chrome-extension://id/models/m/',
      SPECS,
    );
    expect(urls).toEqual([
      'chrome-extension://id/models/m/config.json',
      'chrome-extension://id/models/m/onnx/model.onnx',
      'chrome-extension://id/models/m/tokenizer.json',
    ]);
  });

  it('allFilesOk is false for an empty list', () => {
    expect(allFilesOk([])).toBe(false);
  });
});