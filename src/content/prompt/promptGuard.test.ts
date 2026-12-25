import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { sendRequest } from '../../shared/client';
import type { NerResult } from '../../shared/ml';
import type { ConfirmDialog, DialogCallbacks, DialogRow, ShowOptions } from '../ui/confirmDialog';
import { PromptGuard, type ConfirmedMasking } from './promptGuard';

type AnyRequest = { type: string; [key: string]: unknown };
type Handler = (request: AnyRequest) => unknown;

interface Harness {
  guard: PromptGuard;
  setText(text: string): void;
  sent: AnyRequest[];
  shown: Array<{ rows: DialogRow[]; callbacks: DialogCallbacks; options: ShowOptions }>;
  dialog: ConfirmDialog & { hide: ReturnType<typeof vi.fn>; showResult: ReturnType<typeof vi.fn>; setPlaceholders: ReturnType<typeof vi.fn> };
  onConfirmed: ReturnType<typeof vi.fn>;
}

const NO_MODEL: NerResult = { available: false, reason: 'files_missing', stale: false, truncated: false, entities: [] };

function itemsOf(request: AnyRequest): Array<{ category: string; value: string }> {
  return request['items'] as Array<{ category: string; value: string }>;
}

function setup(handlers: Record<string, Handler> = {}, withConfirm = false): Harness {
  let text = '';
  const sent: AnyRequest[] = [];
  const shown: Harness['shown'] = [];
  const defaults: Record<string, Handler> = {
    NER_DETECT: () => ({ ok: true, data: NO_MODEL }),
    MAP_PREVIEW: (r) => ({ ok: true, data: { placeholders: itemsOf(r).map((it, i) => `[${it.category}_${i + 1}]`) } }),
    MAP_ASSIGN: (r) => ({ ok: true, data: { placeholders: itemsOf(r).map((it, i) => `[${it.category}_${i + 1}]`) } }),
  };
  const send = (async (request: AnyRequest) => {
    sent.push(request);
    const handler = handlers[request.type] ?? defaults[request.type];
    return handler ? handler(request) : { ok: false, error: 'unexpected' };
  }) as unknown as typeof sendRequest;

  let open = false;
  const dialog = {
    show: vi.fn((rows: readonly DialogRow[], callbacks: DialogCallbacks, options: ShowOptions = {}) => {
      open = true;
      shown.push({ rows: [...rows], callbacks, options });
    }),
    setPlaceholders: vi.fn(),
    showResult: vi.fn(),
    hide: vi.fn(() => {
      open = false;
    }),
    isOpen: () => open,
  };
  const onConfirmed = vi.fn();
  const guard = new PromptGuard({
    readText: () => text,
    send,
    dialog,
    ...(withConfirm ? { onConfirmed: (r: ConfirmedMasking) => onConfirmed(r) } : {}),
  });
  return { guard, setText: (t) => (text = t), sent, shown, dialog, onConfirmed };
}

async function idle(ms = 700): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
}

const promptRequests = (h: Harness): AnyRequest[] => h.sent.filter((r) => r.type === 'NER_DETECT' && r['requestKey'] === 'prompt');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('PromptGuard detection flow', () => {
  it('checks the text 700 ms after typing stops and offers the popup', async () => {
    const h = setup();
    h.setText('Mail rahul@gmail.com');
    h.guard.notifyInput();
    await idle(699);
    expect(h.shown).toHaveLength(0);
    await idle(1);
    expect(h.shown).toHaveLength(1);
    expect(h.shown[0]?.rows).toMatchObject([{ label: 'Email address', display: 'rahul@gmail.com', count: 1, placeholder: '[email_1]' }]);
  });

  it('warms up the model once, on the first keystroke', async () => {
    const h = setup();
    h.setText('hi');
    h.guard.notifyInput();
    h.guard.notifyInput();
    const warmups = h.sent.filter((r) => r['requestKey'] === 'warmup');
    expect(warmups).toHaveLength(1);
  });

  it('closes the popup when typing resumes and does not mask anything by itself', async () => {
    const h = setup();
    h.setText('Mail rahul@gmail.com');
    h.guard.notifyInput();
    await idle();
    expect(h.dialog.isOpen()).toBe(true);

    h.guard.notifyInput();
    expect(h.dialog.hide).toHaveBeenCalledTimes(1);
    expect(h.sent.some((r) => r.type === 'MAP_ASSIGN')).toBe(false);
  });

  it('does not recheck text that has not changed', async () => {
    const h = setup();
    h.setText('nothing sensitive here');
    h.guard.notifyInput();
    await idle();
    h.guard.notifyInput();
    await idle();
    expect(promptRequests(h)).toHaveLength(1);
  });

  it('folds repeated values into one row and ignores low-confidence matches', async () => {
    const h = setup();
    h.setText('rahul@gmail.com and RAHUL@gmail.com');
    h.guard.notifyInput();
    await idle();
    expect(h.shown[0]?.rows).toHaveLength(1);
    expect(h.shown[0]?.rows[0]?.count).toBe(2);

    const low = setup();
    low.setText('code ABC1234567'); // only a low-confidence voter-ID pattern
    low.guard.notifyInput();
    await idle();
    expect(low.shown).toHaveLength(0);
  });

  it('adds names and places found by the local model', async () => {
    const h = setup({
      NER_DETECT: (r) =>
        r['requestKey'] === 'prompt'
          ? { ok: true, data: { available: true, reason: 'ok', stale: false, truncated: false, entities: [{ category: 'name', start: 0, end: 5, score: 0.99 }] } }
          : { ok: true, data: NO_MODEL },
    });
    h.setText('Priya wrote to a@b.com');
    h.guard.notifyInput();
    await idle();
    expect(h.shown[0]?.rows.map((r) => r.label)).toEqual(['Name', 'Email address']);
  });

  it('falls back to pattern results when the model is too slow', async () => {
    const h = setup({ NER_DETECT: () => new Promise(() => undefined) });
    h.setText('Mail rahul@gmail.com');
    h.guard.notifyInput();
    await idle(700);
    expect(h.shown).toHaveLength(0);
    await idle(3000);
    expect(h.shown).toHaveLength(1);
    expect(h.shown[0]?.rows).toHaveLength(1);
  });

  it('drops results for text that changed while the model was working', async () => {
    let release: (value: unknown) => void = () => undefined;
    const h = setup({
      NER_DETECT: (r) => (r['requestKey'] === 'prompt' ? new Promise((resolve) => (release = resolve)) : { ok: true, data: NO_MODEL }),
    });
    h.setText('Mail rahul@gmail.com');
    h.guard.notifyInput();
    await idle(); // model request now pending

    h.setText('Mail rahul@gmail.com and more');
    h.guard.notifyInput();
    release({ ok: true, data: NO_MODEL });
    await idle(0);
    expect(h.shown).toHaveLength(0); // the old run was abandoned
  });
});

describe('PromptGuard dismissal and selection', () => {
  it('stays quiet for the same findings after Cancel, but speaks up when they change', async () => {
    const h = setup();
    h.setText('a rahul@gmail.com');
    h.guard.notifyInput();
    await idle();
    h.shown[0]?.callbacks.onCancel();

    h.setText('b rahul@gmail.com'); // different text, same finding
    h.guard.notifyInput();
    await idle();
    expect(h.shown).toHaveLength(1);

    h.setText('b rahul@gmail.com 9876543210'); // a new finding
    h.guard.notifyInput();
    await idle();
    expect(h.shown).toHaveLength(2);
  });

  it('prepares placeholders again for just the checked items', async () => {
    const h = setup();
    h.setText('rahul@gmail.com 9876543210');
    h.guard.notifyInput();
    await idle();

    h.shown[0]?.callbacks.onSelectionChange([1]);
    await idle(0);
    const previews = h.sent.filter((r) => r.type === 'MAP_PREVIEW');
    expect(itemsOf(previews[previews.length - 1] as AnyRequest)).toEqual([{ category: 'phone', value: '9876543210' }]);
    expect(h.dialog.setPlaceholders).toHaveBeenCalledWith(new Map([[1, '[phone_1]']]));
  });

  it('disables masking when placeholders cannot be prepared', async () => {
    const h = setup({ MAP_PREVIEW: () => ({ ok: false, error: 'No active session' }) });
    h.setText('rahul@gmail.com');
    h.guard.notifyInput();
    await idle();
    expect(h.shown[0]?.options.maskEnabled).toBe(false);
    expect(h.shown[0]?.options.notice).toContain('not available');
  });
});

describe('PromptGuard confirmation', () => {
  it('reserves placeholders only for the selected items, then reports them', async () => {
    const h = setup({}, true);
    h.setText('rahul@gmail.com 9876543210');
    h.guard.notifyInput();
    await idle();

    h.shown[0]?.callbacks.onMask([0]);
    await idle(0);
    const assign = h.sent.find((r) => r.type === 'MAP_ASSIGN');
    expect(itemsOf(assign as AnyRequest)).toEqual([{ category: 'email', value: 'rahul@gmail.com' }]);

    expect(h.onConfirmed).toHaveBeenCalledTimes(1);
    const result = h.onConfirmed.mock.calls[0]?.[0] as ConfirmedMasking;
    expect(result.groups).toMatchObject([{ category: 'email', placeholder: '[email_1]', spans: [{ start: 0, end: 15 }] }]);
    expect(h.dialog.showResult).not.toHaveBeenCalled();
  });

  it('shows a note when nothing consumes the confirmation yet', async () => {
    const h = setup();
    h.setText('rahul@gmail.com');
    h.guard.notifyInput();
    await idle();
    h.shown[0]?.callbacks.onMask([0]);
    await idle(0);
    expect(h.dialog.showResult).toHaveBeenCalledTimes(1);
    expect(String(h.dialog.showResult.mock.calls[0]?.[0])).toContain('[email_1]');
    expect(String(h.dialog.showResult.mock.calls[0]?.[0])).not.toContain('rahul@gmail.com');
  });

  it('reports failure instead of pretending when placeholders are missing', async () => {
    const h = setup({ MAP_ASSIGN: () => ({ ok: true, data: { placeholders: [null] } }) }, true);
    h.setText('rahul@gmail.com');
    h.guard.notifyInput();
    await idle();
    h.shown[0]?.callbacks.onMask([0]);
    await idle(0);
    expect(h.onConfirmed).not.toHaveBeenCalled();
    expect(String(h.dialog.showResult.mock.calls[0]?.[0])).toContain('Nothing was changed');
  });

  it('stop() cancels pending work and closes the popup', async () => {
    const h = setup();
    h.setText('rahul@gmail.com');
    h.guard.notifyInput();
    h.guard.stop();
    await idle();
    expect(h.shown).toHaveLength(0);

    h.guard.notifyInput();
    await idle();
    expect(h.dialog.isOpen()).toBe(true);
    h.guard.stop();
    expect(h.dialog.isOpen()).toBe(false);
  });
});