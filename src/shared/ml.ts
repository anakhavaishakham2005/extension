import { z } from 'zod';

/** Folder name under public/models/ (and in the built extension). */
export const MODEL_ID = 'bert-base-NER';
export const MODEL_DIR = `models/${MODEL_ID}`;
export const MODEL_DTYPE = 'q8';
export const MODEL_DEVICE = 'wasm';
/** Where the files come from (shown to the user; the extension itself never downloads anything). */
export const MODEL_SOURCE_BASE = 'https://huggingface.co/Xenova/bert-base-NER/resolve/main/';

export interface ModelFileSpec {
  /** Path inside the model folder. */
  path: string;
  /** Files smaller than this are treated as incomplete or wrong downloads. */
  minBytes: number;
}

export const MODEL_FILES: readonly ModelFileSpec[] = [
  { path: 'config.json', minBytes: 200 },
  { path: 'tokenizer.json', minBytes: 100_000 },
  { path: 'tokenizer_config.json', minBytes: 20 },
  { path: 'onnx/model_quantized.onnx', minBytes: 90_000_000 },
];

/** Link to download one model file (opened by the user; the extension never downloads it itself). */
export function modelFileUrl(path: string): string {
  return `${MODEL_SOURCE_BASE}${path}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export type ModelState = 'files_missing' | 'not_loaded' | 'loading' | 'ready' | 'error';

export interface ModelFileStatus {
  path: string;
  state: 'ok' | 'missing' | 'too_small';
  bytes: number | null;
}

export interface ModelStatus {
  state: ModelState;
  files: ModelFileStatus[];
  modelId: string;
  dtype: string;
  device: string;
  runtimeVersion: string;
  /** Total size of the model files found, in bytes. */
  storageBytes: number;
  loadMs: number | null;
  /** Short, non-sensitive description of the last loading problem. */
  error: string | null;
}

export type NerCategory = 'name' | 'location';

/** A name or place found by the model, as a character range in the text that was sent. */
export interface NerEntity {
  category: NerCategory;
  start: number;
  end: number;
  score: number;
}

export type NerReason = 'ok' | 'files_missing' | 'loading_failed' | 'inference_error' | 'cooldown';

export interface NerResult {
  /** False when the model could not be used; callers fall back to regex-only detection. */
  available: boolean;
  reason: NerReason;
  /** True when a newer request for the same key replaced this one. */
  stale: boolean;
  /** True when the text was longer than the model scan limit. */
  truncated: boolean;
  entities: NerEntity[];
}

/** Messages from the service worker to the offscreen document. */
export const OffscreenRequestSchema = z.discriminatedUnion('op', [
  z.object({ target: z.literal('offscreen'), op: z.literal('status') }),
  z.object({ target: z.literal('offscreen'), op: z.literal('load') }),
  z.object({ target: z.literal('offscreen'), op: z.literal('unload') }),
  z.object({
    target: z.literal('offscreen'),
    op: z.literal('detect'),
    text: z.string().max(100_000),
    requestKey: z.string().min(1).max(64),
    requestId: z.number().int().min(0),
  }),
]);

export type OffscreenRequest = z.infer<typeof OffscreenRequestSchema>;