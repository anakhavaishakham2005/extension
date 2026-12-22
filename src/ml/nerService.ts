import type { NerEntity, NerResult } from '../shared/ml';
import { chunkText, dedupeEntities, entitiesFromTokens, type RawToken } from './nerPostprocess';

export interface LoadedModel {
  /** Runs the model on one chunk of text. */
  run(text: string): Promise<RawToken[]>;
  dispose(): Promise<void>;
}

export interface ModelLoader {
  load(): Promise<LoadedModel>;
}

export type ServiceState = 'not_loaded' | 'loading' | 'ready' | 'error';

export interface NerServiceOptions {
  loader: ModelLoader;
  now?: () => number;
  /** Characters per model call. */
  chunkChars?: number;
  /** Texts needing more chunks than this are only partly scanned. */
  maxChunks?: number;
  /** After a failed load, wait this long before trying again. */
  retryAfterMs?: number;
}

const yieldToEventLoop = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function describeLoadError(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 200) : 'Unknown error';
}

/** Loads the model lazily and turns text into name/location entities. Holds no text after a call returns. */
export class NerService {
  private model: LoadedModel | null = null;
  private loading: Promise<void> | null = null;
  private state: ServiceState = 'not_loaded';
  private loadMs: number | null = null;
  private error: string | null = null;
  private failedAt = 0;
  private lastUsed = 0;
  private readonly now: () => number;

  constructor(private readonly options: NerServiceOptions) {
    this.now = options.now ?? Date.now;
  }

  info(): { state: ServiceState; loadMs: number | null; error: string | null } {
    return { state: this.state, loadMs: this.loadMs, error: this.error };
  }

  /** Loads the model if needed. Throws when loading fails. */
  async load(): Promise<void> {
    if (this.model) return;
    this.loading ??= this.doLoad().finally(() => {
      this.loading = null;
    });
    await this.loading;
  }

  private async doLoad(): Promise<void> {
    this.state = 'loading';
    const started = this.now();
    try {
      this.model = await this.options.loader.load();
      this.state = 'ready';
      this.loadMs = this.now() - started;
      this.error = null;
      this.lastUsed = this.now();
    } catch (error) {
      this.state = 'error';
      this.error = describeLoadError(error);
      this.failedAt = this.now();
      throw error;
    }
  }

  async unload(): Promise<void> {
    const model = this.model;
    this.model = null;
    this.state = 'not_loaded';
    this.loadMs = null;
    if (model) await model.dispose().catch(() => undefined);
  }

  /** Frees the model memory when it has not been used for `idleMs`. Returns true if it unloaded. */
  async unloadIfIdle(idleMs: number): Promise<boolean> {
    if (!this.model || this.now() - this.lastUsed < idleMs) return false;
    await this.unload();
    return true;
  }

  /**
   * Finds names and places in `text`. `isStale` is checked between chunks so work for text the user
   * has already changed stops early.
   */
  async detect(text: string, isStale: () => boolean): Promise<NerResult> {
    const result = (partial: Partial<NerResult>): NerResult => ({
      available: true,
      reason: 'ok',
      stale: false,
      truncated: false,
      entities: [],
      ...partial,
    });

    if (this.state === 'error' && this.now() - this.failedAt < (this.options.retryAfterMs ?? 15_000)) {
      return result({ available: false, reason: 'cooldown' });
    }
    try {
      await this.load();
    } catch {
      return result({ available: false, reason: 'loading_failed' });
    }
    const model = this.model;
    if (!model) return result({ available: false, reason: 'loading_failed' });

    const all = chunkText(text, this.options.chunkChars ?? 800);
    const maxChunks = this.options.maxChunks ?? 40;
    const truncated = all.length > maxChunks;
    const entities: NerEntity[] = [];

    try {
      for (const chunk of all.slice(0, maxChunks)) {
        if (isStale()) return result({ stale: true, truncated });
        const tokens = await model.run(chunk.text);
        for (const entity of entitiesFromTokens(chunk.text, tokens)) {
          entities.push({ ...entity, start: entity.start + chunk.start, end: entity.end + chunk.start });
        }
        await yieldToEventLoop(); // lets newer requests arrive so stale work can stop
      }
    } catch {
      // The error may contain input text, so only a fixed reason is reported.
      return result({ available: false, reason: 'inference_error', truncated });
    }
    this.lastUsed = this.now();
    return result({ entities: dedupeEntities(entities), truncated });
  }
}