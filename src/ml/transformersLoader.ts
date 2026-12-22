import { env, LogLevel, pipeline } from '@huggingface/transformers';
import { z } from 'zod';
// The ONNX Runtime WebAssembly files ship inside the extension (Vite copies them into the build).
import ortFactoryUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url';
import ortWasmUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url';
import { MODEL_DEVICE, MODEL_DTYPE, MODEL_ID } from '../shared/ml';
import type { RawToken } from './nerPostprocess';
import type { LoadedModel, ModelLoader } from './nerService';

const TokenListSchema = z.array(
  z.object({
    word: z.string(),
    score: z.number(),
    entity_group: z.string().optional(),
    entity: z.string().optional(),
  }),
);

/**
 * Configures Transformers.js to use only files shipped inside the extension: no remote models, no CDN
 * scripts, no browser cache. Call once, in the offscreen document.
 */
export function createTransformersLoader(): ModelLoader & { runtimeVersion: string } {
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.useBrowserCache = false;
  env.useWasmCache = false; // keeps the WASM loader a plain extension URL (no blob: scripts)
  env.localModelPath = chrome.runtime.getURL('models/');
  env.logLevel = LogLevel.ERROR;

  const wasm = env.backends.onnx.wasm;
  if (wasm) {
    // The default points at a CDN; use the copies bundled in the extension instead.
    wasm.wasmPaths = {
      mjs: new URL(ortFactoryUrl, import.meta.url).href,
      wasm: new URL(ortWasmUrl, import.meta.url).href,
    };
    wasm.numThreads = 1; // multi-threading needs cross-origin isolation, which extension pages do not have
    wasm.proxy = false;
  }

  return {
    runtimeVersion: env.version,
    async load(): Promise<LoadedModel> {
      const pipe = await pipeline('token-classification', MODEL_ID, {
        dtype: MODEL_DTYPE,
        device: MODEL_DEVICE,
      });
      return {
        async run(text: string): Promise<RawToken[]> {
          const output: unknown = await pipe(text, { aggregation_strategy: 'simple' });
          const parsed = TokenListSchema.safeParse(output);
          if (!parsed.success) throw new Error('Unexpected model output');
          return parsed.data;
        },
        async dispose(): Promise<void> {
          await pipe.dispose();
        },
      };
    },
  };
}