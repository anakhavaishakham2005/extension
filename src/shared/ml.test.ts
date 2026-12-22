import { describe, expect, it } from 'vitest';
import { MODEL_FILES, formatBytes, modelFileUrl } from './ml';

describe('model file list', () => {
  it('lists each file once, including the quantized model', () => {
    const paths = MODEL_FILES.map((f) => f.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toContain('onnx/model_quantized.onnx');
  });

  it('builds Hugging Face download links', () => {
    expect(modelFileUrl('config.json')).toBe('https://huggingface.co/Xenova/bert-base-NER/resolve/main/config.json');
  });
});

describe('formatBytes', () => {
  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(109_000_000)).toBe('104.0 MB');
  });
});