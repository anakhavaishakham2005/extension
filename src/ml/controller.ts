import {
  MODEL_DEVICE,
  MODEL_DTYPE,
  MODEL_ID,
  type ModelFileStatus,
  type ModelStatus,
  type NerResult,
  type OffscreenRequest,
} from '../shared/ml';
import { allFilesOk } from './modelFiles';
import { NerService } from './nerService';

export type OffscreenReply =
  | { ok: true; data: ModelStatus | NerResult }
  | { ok: false; error: string };

export interface ControllerDeps {
  service: NerService;
  checkFiles: () => Promise<ModelFileStatus[]>;
  runtimeVersion: string;
}

const MAX_TRACKED_KEYS = 200;

/** Handles the requests the service worker sends to the offscreen document. */
export function createController({ service, checkFiles, runtimeVersion }: ControllerDeps) {
  const latestByKey = new Map<string, number>();

  async function status(): Promise<ModelStatus> {
    const files = await checkFiles();
    const info = service.info();
    let state: ModelStatus['state'];
    if (info.state === 'ready' || info.state === 'loading') state = info.state;
    else if (!allFilesOk(files)) state = 'files_missing';
    else state = info.state === 'error' ? 'error' : 'not_loaded';

    return {
      state,
      files,
      modelId: MODEL_ID,
      dtype: MODEL_DTYPE,
      device: MODEL_DEVICE,
      runtimeVersion,
      storageBytes: files.reduce((sum, file) => sum + (file.bytes ?? 0), 0),
      loadMs: info.loadMs,
      error: info.error,
    };
  }

  async function detect(text: string, key: string, requestId: number): Promise<NerResult> {
    if (latestByKey.size > MAX_TRACKED_KEYS) latestByKey.clear();
    latestByKey.set(key, Math.max(latestByKey.get(key) ?? -1, requestId));
    const isStale = (): boolean => (latestByKey.get(key) ?? -1) > requestId;

    const result = await service.detect(text, isStale);
    if (!result.available && result.reason === 'loading_failed') {
      // Tell "files not added yet" apart from other loading problems.
      if (!allFilesOk(await checkFiles())) return { ...result, reason: 'files_missing' };
    }
    return result;
  }

  async function handle(request: OffscreenRequest): Promise<OffscreenReply> {
    try {
      switch (request.op) {
        case 'status':
          return { ok: true, data: await status() };
        case 'load':
          await service.load().catch(() => undefined); // the failure is reported through the status
          return { ok: true, data: await status() };
        case 'unload':
          await service.unload();
          return { ok: true, data: await status() };
        case 'detect':
          return { ok: true, data: await detect(request.text, request.requestKey, request.requestId) };
      }
    } catch {
      return { ok: false, error: 'Model request failed' };
    }
  }

  return { handle, unloadIfIdle: (idleMs: number) => service.unloadIfIdle(idleMs) };
}