import { z } from 'zod';
import type { PiiCategory } from '../detection/types';
import {
  MAX_ENTRIES_PER_SESSION,
  MAX_VALUE_LENGTH,
  MappingSummarySchema,
  type MappingSummary,
  type MaskItem,
} from '../shared/mapping';
import { PlatformSchema, type Platform } from '../shared/platform';
import type { KeyValueStore } from '../tracking/types';
import { mappingKey } from './normalize';
import { formatPlaceholder, placeholderPrefix } from './placeholders';

/** Identifies one temporary mapping: a tab, one session in it, and the platform. */
export interface SessionScope {
  tabId: number;
  sessionId: string;
  platform: Platform;
}

const INDEX_KEY = 'mappingIndex';

const EntrySchema = z.object({
  placeholder: z.string(),
  category: z.string(),
  key: z.string(),
  value: z.string(),
});

const RecordSchema = z.object({
  sessionId: z.string(),
  platform: PlatformSchema,
  createdAt: z.number(),
  counters: z.record(z.string(), z.number()),
  entries: z.array(EntrySchema),
});
type MappingRecord = z.infer<typeof RecordSchema>;

const IndexSchema = z.array(MappingSummarySchema);

function recordKey(scope: SessionScope): string {
  return `map:${scope.tabId}:${scope.sessionId}:${scope.platform}`;
}

function summaryKey(summary: MappingSummary): string {
  return recordKey(summary);
}

/**
 * Temporary map between original values and placeholders, one per tab session.
 * Stored only in the store it is given (chrome.storage.session in the extension: memory only, cleared
 * when the browser closes). Never writes originals anywhere else and never logs them.
 */
export class MappingManager {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly kv: KeyValueStore,
    private readonly now: () => number,
  ) {}

  /** All operations run one at a time so concurrent requests cannot hand out the same placeholder twice. */
  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async readIndex(): Promise<MappingSummary[]> {
    const parsed = IndexSchema.safeParse(await this.kv.get(INDEX_KEY));
    return parsed.success ? parsed.data : [];
  }

  private async readRecord(scope: SessionScope): Promise<MappingRecord | null> {
    const parsed = RecordSchema.safeParse(await this.kv.get(recordKey(scope)));
    return parsed.success ? parsed.data : null;
  }

  /**
   * Hands out placeholders for `items` inside `record` (same order as the items). The same value always
   * gets the same placeholder. `null` means the item could not be mapped (empty, too long, session full).
   */
  private allocate(record: MappingRecord, items: readonly MaskItem[]): Array<string | null> {
    const result: Array<string | null> = [];
    for (const item of items) {
      if (item.value.trim() === '' || item.value.length > MAX_VALUE_LENGTH) {
        result.push(null);
        continue;
      }
      const key = `${item.category}:${mappingKey(item.category, item.value)}`;
      let entry = record.entries.find((e) => e.key === key);
      if (!entry) {
        if (record.entries.length >= MAX_ENTRIES_PER_SESSION) {
          result.push(null);
          continue;
        }
        const prefix = placeholderPrefix(item.category as PiiCategory);
        const next = (record.counters[prefix] ?? 0) + 1;
        record.counters[prefix] = next;
        entry = { placeholder: formatPlaceholder(prefix, next), category: item.category, key, value: item.value };
        record.entries.push(entry);
      }
      result.push(entry.placeholder);
    }
    return result;
  }

  private emptyRecord(scope: SessionScope): MappingRecord {
    return {
      sessionId: scope.sessionId,
      platform: scope.platform,
      createdAt: this.now(),
      counters: {},
      entries: [],
    };
  }

  /**
   * Returns one placeholder per item (same order) and remembers them. The same value always gets the
   * same placeholder in this session. `null` means the item could not be mapped.
   */
  assign(scope: SessionScope, items: readonly MaskItem[]): Promise<Array<string | null>> {
    return this.serialize(async () => {
      const record = (await this.readRecord(scope)) ?? this.emptyRecord(scope);
      const result = this.allocate(record, items);

      await this.kv.set(recordKey(scope), record);
      const summary: MappingSummary = {
        tabId: scope.tabId,
        sessionId: scope.sessionId,
        platform: scope.platform,
        createdAt: record.createdAt,
        entries: record.entries.length,
      };
      const index = (await this.readIndex()).filter((s) => summaryKey(s) !== recordKey(scope));
      await this.kv.set(INDEX_KEY, [...index, summary]);
      return result;
    });
  }

  /**
   * The placeholders `assign` would return for `items`, without remembering anything. Used by the
   * confirmation popup, because originals are stored only once the user confirms.
   */
  preview(scope: SessionScope, items: readonly MaskItem[]): Promise<Array<string | null>> {
    return this.serialize(async () => {
      const draft = structuredClone((await this.readRecord(scope)) ?? this.emptyRecord(scope));
      return this.allocate(draft, items);
    });
  }

  /** Original values for the placeholders this session knows. Unknown placeholders are left out. */
  resolve(scope: SessionScope, placeholders: readonly string[]): Promise<Record<string, string>> {
    return this.serialize(async () => {
      const record = await this.readRecord(scope);
      const values: Record<string, string> = {};
      if (!record) return values;
      for (const placeholder of placeholders) {
        const entry = record.entries.find((e) => e.placeholder === placeholder);
        if (entry) values[placeholder] = entry.value;
      }
      return values;
    });
  }

  /** Counts per session. Never includes values. */
  summary(): Promise<MappingSummary[]> {
    return this.serialize(() => this.readIndex());
  }

  clearSession(tabId: number, sessionId: string): Promise<void> {
    return this.serialize(async () => {
      const index = await this.readIndex();
      const matching = index.filter((s) => s.tabId === tabId && s.sessionId === sessionId);
      for (const summary of matching) await this.kv.remove(summaryKey(summary));
      await this.kv.set(
        INDEX_KEY,
        index.filter((s) => !matching.includes(s)),
      );
    });
  }

  /** Deletes every mapping. Returns how many sessions were cleared. */
  clearAll(): Promise<number> {
    return this.serialize(async () => {
      const index = await this.readIndex();
      for (const summary of index) await this.kv.remove(summaryKey(summary));
      await this.kv.remove(INDEX_KEY);
      return index.length;
    });
  }

  /** Deletes mappings that do not belong to a live session (left over after a crash or restart). */
  sweep(live: ReadonlyArray<{ tabId: number; sessionId: string }>): Promise<number> {
    return this.serialize(async () => {
      const index = await this.readIndex();
      const keep: MappingSummary[] = [];
      let removed = 0;
      for (const summary of index) {
        const isLive = live.some((l) => l.tabId === summary.tabId && l.sessionId === summary.sessionId);
        if (isLive) keep.push(summary);
        else {
          await this.kv.remove(summaryKey(summary));
          removed += 1;
        }
      }
      await this.kv.set(INDEX_KEY, keep);
      return removed;
    });
  }
}