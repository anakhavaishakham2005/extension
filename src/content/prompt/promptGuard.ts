import { combineDetections, nerToDetections } from '../../detection/combine';
import { detectPii } from '../../detection/engine';
import { CONFIDENCE_RANK, type Confidence, type Detection } from '../../detection/types';
import type { sendRequest } from '../../shared/client';
import { debug } from '../../shared/logger';
import type { ConfirmDialog, DialogRow } from '../ui/confirmDialog';
import { fingerprint } from './fingerprint';
import { groupDetections, groupSignature, type DetectionGroup } from './groups';

type Send = typeof sendRequest;

/** Items below this confidence are not offered in the popup (configurable in a later phase). */
export const POPUP_MIN_CONFIDENCE: Confidence = 'medium';

export interface ConfirmedGroup extends DetectionGroup {
  placeholder: string;
}

/** What the user confirmed: the groups to replace, with their placeholders. */
export interface ConfirmedMasking {
  /** Fingerprint of the prompt text the findings belong to. */
  textFingerprint: string;
  groups: ConfirmedGroup[];
}

export interface PromptGuardOptions {
  /** The current prompt text, or null when the prompt box cannot be found. */
  readText: () => string | null;
  send: Send;
  dialog: ConfirmDialog;
  minConfidence?: Confidence;
  /** Quiet time after the last keystroke before the text is checked. */
  debounceMs?: number;
  /** How long to wait for the local model before showing pattern results only. */
  modelWaitMs?: number;
  /** Called after the user confirmed and placeholders were reserved. Without it, a note is shown. */
  onConfirmed?: (result: ConfirmedMasking) => void;
}

interface Current {
  groups: DetectionGroup[];
  fingerprint: string;
  signature: string;
}

const MAX_NER_CHARS = 100_000;
const MAX_REMEMBERED_DISMISSALS = 50;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/**
 * Watches the prompt box: 700 ms after typing stops it looks for sensitive values (patterns plus the
 * local model) and offers the confirmation popup. It never changes the prompt itself.
 */
export class PromptGuard {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private runId = 0;
  private previewId = 0;
  private lastFingerprint = '';
  private warmedUp = false;
  private current: Current | null = null;
  private readonly dismissed: string[] = [];

  constructor(private readonly options: PromptGuardOptions) {}

  private get minConfidence(): Confidence {
    return this.options.minConfidence ?? POPUP_MIN_CONFIDENCE;
  }

  /** Call on every input event in the prompt box. */
  notifyInput(): void {
    if (!this.warmedUp) {
      this.warmedUp = true;
      // Starts loading the local model while the user is still typing.
      void this.options.send({ type: 'NER_DETECT', text: 'Warming up the local model.', requestKey: 'warmup', requestId: 0 });
    }
    this.runId += 1; // work for older text is now out of date
    this.closeDialog(); // typing resumed
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run(this.runId);
    }, this.options.debounceMs ?? 700);
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.runId += 1;
    this.previewId += 1;
    this.closeDialog();
    this.lastFingerprint = '';
  }

  private closeDialog(): void {
    if (this.current !== null) this.options.dialog.hide();
    this.current = null;
  }

  private rememberDismissed(signature: string): void {
    this.dismissed.push(signature);
    if (this.dismissed.length > MAX_REMEMBERED_DISMISSALS) this.dismissed.shift();
  }

  private async findModelDetections(text: string): Promise<Detection[]> {
    if (text.trim().length < 3) return [];
    const reply = await withTimeout(
      this.options.send({
        type: 'NER_DETECT',
        text: text.slice(0, MAX_NER_CHARS),
        requestKey: 'prompt',
        requestId: this.runId,
      }),
      this.options.modelWaitMs ?? 3000,
    );
    if (!reply || !reply.ok || !reply.data.available || reply.data.stale) return [];
    return nerToDetections(text, reply.data.entities).filter(
      (d) => CONFIDENCE_RANK[d.confidence] >= CONFIDENCE_RANK[this.minConfidence],
    );
  }

  private async run(runId: number): Promise<void> {
    const text = this.options.readText();
    if (text === null || text.trim() === '') return;
    const printed = fingerprint(text);
    if (printed === this.lastFingerprint) return; // unchanged since the last check
    this.lastFingerprint = printed;

    const regex = detectPii(text, { minConfidence: this.minConfidence });
    const model = await this.findModelDetections(text);
    if (runId !== this.runId) return; // typing resumed while the model worked

    const latest = this.options.readText();
    if (latest === null || fingerprint(latest) !== printed) return;

    const groups = groupDetections(combineDetections(regex, model));
    if (groups.length === 0) return;
    const signature = groupSignature(groups);
    if (this.dismissed.includes(signature)) return; // the user already said no to exactly this

    const preview = await this.preview(groups);
    if (runId !== this.runId) return;

    this.current = { groups, fingerprint: printed, signature };
    const rows: DialogRow[] = groups.map((g, i) => ({
      id: g.id,
      label: g.label,
      display: g.display,
      count: g.count,
      confidence: g.confidence,
      placeholder: preview?.[i] ?? null,
    }));
    this.options.dialog.show(
      rows,
      {
        onSelectionChange: (ids) => void this.refreshPreview(ids),
        onMask: (ids) => void this.confirm(ids),
        onCancel: () => {
          this.rememberDismissed(signature);
          this.closeDialog();
        },
      },
      preview === null ? { maskEnabled: false, notice: 'Placeholders are not available right now. Reload this page and try again.' } : {},
    );
  }

  /** Placeholders the selected groups would get, or null if they cannot be prepared. */
  private async preview(groups: readonly DetectionGroup[]): Promise<Array<string | null> | null> {
    if (groups.length === 0) return [];
    const reply = await this.options.send({
      type: 'MAP_PREVIEW',
      items: groups.map((g) => ({ category: g.category, value: g.value })),
    });
    return reply.ok ? reply.data.placeholders : null;
  }

  private async refreshPreview(ids: readonly number[]): Promise<void> {
    const current = this.current;
    if (!current) return;
    const selected = current.groups.filter((g) => ids.includes(g.id));
    const requestId = (this.previewId += 1);
    const placeholders = await this.preview(selected);
    if (requestId !== this.previewId || this.current !== current || placeholders === null) return;
    const map = new Map<number, string | null>();
    selected.forEach((g, i) => map.set(g.id, placeholders[i] ?? null));
    this.options.dialog.setPlaceholders(map);
  }

  private async confirm(ids: readonly number[]): Promise<void> {
    const current = this.current;
    if (!current) return;
    const selected = current.groups.filter((g) => ids.includes(g.id));
    if (selected.length === 0) return;

    const reply = await this.options.send({
      type: 'MAP_ASSIGN',
      items: selected.map((g) => ({ category: g.category, value: g.value })),
    });
    const placeholders = reply.ok ? reply.data.placeholders : null;
    if (this.current !== current) return; // closed or replaced while waiting

    if (!placeholders || placeholders.some((p) => p === null)) {
      debug('confirm-failed');
      this.options.dialog.showResult(
        'Could not prepare placeholders for all selected items. Nothing was changed. Reload this page and try again.',
      );
      return;
    }

    this.rememberDismissed(current.signature);
    const confirmed: ConfirmedMasking = {
      textFingerprint: current.fingerprint,
      groups: selected.map((g, i) => ({ ...g, placeholder: placeholders[i] ?? '' })),
    };
    this.current = null;
    if (this.options.onConfirmed) {
      this.options.onConfirmed(confirmed);
    } else {
      const names = confirmed.groups.map((g) => g.placeholder).join(', ');
      this.options.dialog.showResult(
        `Confirmed ${confirmed.groups.length} item(s): ${names}. Replacing them in the prompt box arrives in the next update; your text was not changed.`,
      );
    }
  }
}