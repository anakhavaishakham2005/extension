import type { PlatformAdapter } from './adapters/types';

export interface ResponseUpdate {
  messageId: string;
  text: string;
  /** True once the text has stopped changing and the platform is no longer generating. */
  complete: boolean;
  /** True if the message appeared or grew after the user began chatting (not old history). */
  live: boolean;
  element: HTMLElement;
}

export interface AdapterStatus {
  inputFound: boolean;
  sendButtonFound: boolean;
  assistantMessages: number;
  generating: boolean;
}

export interface AdapterCallbacks {
  onInputBound?: (input: HTMLElement) => void;
  /** Raw (not debounced) input text on every input event. */
  onInputText?: (text: string) => void;
  /** Called once per real submission (input actually cleared). */
  onPromptSubmitted?: () => void;
  onResponse?: (update: ResponseUpdate) => void;
  onStatusChange?: (status: AdapterStatus) => void;
}

export interface RuntimeTimings {
  scanThrottleMs: number;
  stableMs: number;
  submitPollMs: number;
  submitTimeoutMs: number;
}

const DEFAULT_TIMINGS: RuntimeTimings = {
  scanThrottleMs: 100,
  stableMs: 1000,
  submitPollMs: 100,
  submitTimeoutMs: 3000,
};

const MAX_COMPLETION_DEFERRALS = 30;

interface MessageState {
  id: string;
  lastText: string;
  completedText: string | null;
  firstSeenLive: boolean;
  grew: boolean;
  deferrals: number;
  timer: number | null;
}

export class AdapterRuntime {
  private readonly timings: RuntimeTimings;
  private input: HTMLElement | null = null;
  private observer: MutationObserver | null = null;
  private scanTimer: number | null = null;
  private submitTimer: number | null = null;
  private readonly messages = new Map<HTMLElement, MessageState>();
  private messageCounter = 0;
  private baselineOpen = true;
  private lastStatusKey = '';
  private running = false;

  constructor(
    private readonly adapter: PlatformAdapter,
    private readonly callbacks: AdapterCallbacks,
    timings: Partial<RuntimeTimings> = {},
  ) {
    this.timings = { ...DEFAULT_TIMINGS, ...timings };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    document.addEventListener('input', this.onInput, true);
    document.addEventListener('keydown', this.onKeyDown, true);
    document.addEventListener('click', this.onClick, true);
    this.observer = new MutationObserver(() => this.scheduleScan());
    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    this.scan();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    document.removeEventListener('input', this.onInput, true);
    document.removeEventListener('keydown', this.onKeyDown, true);
    document.removeEventListener('click', this.onClick, true);
    this.observer?.disconnect();
    this.observer = null;
    if (this.scanTimer !== null) window.clearTimeout(this.scanTimer);
    if (this.submitTimer !== null) window.clearTimeout(this.submitTimer);
    this.scanTimer = null;
    this.submitTimer = null;
    for (const state of this.messages.values()) {
      if (state.timer !== null) window.clearTimeout(state.timer);
    }
    this.messages.clear();
    this.input = null;
    this.lastStatusKey = '';
  }

  // ---- input and submission ----

  private refreshInput(): HTMLElement | null {
    const input = this.adapter.findInput();
    if (input !== this.input) {
      this.input = input;
      if (input) this.callbacks.onInputBound?.(input);
    }
    return input;
  }

  private readonly onInput = (event: Event): void => {
    const input = this.refreshInput();
    if (!input || !(event.target instanceof Node) || !input.contains(event.target)) return;
    this.callbacks.onInputText?.(this.adapter.readInputText(input));
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.isComposing) return;
    const input = this.refreshInput();
    if (!input || !(event.target instanceof Node) || !input.contains(event.target)) return;
    this.beginSubmitWatch(input);
  };

  private readonly onClick = (event: MouseEvent): void => {
    const button = this.adapter.findSendButton();
    if (!button || !(event.target instanceof Node) || !button.contains(event.target)) return;
    const input = this.refreshInput();
    if (input) this.beginSubmitWatch(input);
  };

  /** A submission counts only if the input is actually cleared shortly afterwards. */
  private beginSubmitWatch(input: HTMLElement): void {
    if (this.submitTimer !== null) return;
    if (this.adapter.readInputText(input).trim() === '') return;
    const deadline = Date.now() + this.timings.submitTimeoutMs;

    const poll = (): void => {
      const current = this.adapter.findInput();
      const cleared = current === null || this.adapter.readInputText(current).trim() === '';
      if (cleared) {
        this.submitTimer = null;
        this.baselineOpen = false;
        this.callbacks.onPromptSubmitted?.();
        return;
      }
      if (Date.now() >= deadline) {
        this.submitTimer = null;
        return;
      }
      this.submitTimer = window.setTimeout(poll, this.timings.submitPollMs);
    };
    this.submitTimer = window.setTimeout(poll, this.timings.submitPollMs);
  }

  // ---- scanning and responses ----

  private scheduleScan(): void {
    if (this.scanTimer !== null) return;
    this.scanTimer = window.setTimeout(() => {
      this.scanTimer = null;
      this.scan();
    }, this.timings.scanThrottleMs);
  }

  private scan(): void {
    if (!this.running) return;
    const input = this.refreshInput();
    const button = this.adapter.findSendButton();
    const elements = this.adapter.findAssistantMessages();
    const generating = this.adapter.isGenerating();
    if (generating) this.baselineOpen = false;
    this.syncMessages(elements);

    const status: AdapterStatus = {
      inputFound: input !== null,
      sendButtonFound: button !== null,
      assistantMessages: elements.length,
      generating,
    };
    const key = JSON.stringify(status);
    if (key !== this.lastStatusKey) {
      this.lastStatusKey = key;
      this.callbacks.onStatusChange?.(status);
    }
  }

  private syncMessages(elements: HTMLElement[]): void {
    const present = new Set(elements);
    for (const [element, state] of this.messages) {
      if (!present.has(element)) {
        if (state.timer !== null) window.clearTimeout(state.timer);
        this.messages.delete(element);
      }
    }
    // Only new messages and the last two are re-read, to keep long chats cheap.
    const tailStart = Math.max(0, elements.length - 2);
    elements.forEach((element, index) => {
      let state = this.messages.get(element);
      const isNew = state === undefined;
      if (state === undefined) {
        this.messageCounter += 1;
        state = {
          id: `${this.adapter.platform}-${this.messageCounter}`,
          lastText: '',
          completedText: null,
          firstSeenLive: !this.baselineOpen,
          grew: false,
          deferrals: 0,
          timer: null,
        };
        this.messages.set(element, state);
      }
      if (!isNew && index < tailStart) return;
      this.evaluateMessage(element, state);
    });
  }

  private evaluateMessage(element: HTMLElement, state: MessageState): void {
    const text = (element.textContent ?? '').trim();
    if (text === state.lastText) return;
    if (state.lastText !== '') state.grew = true;
    state.lastText = text;
    this.emit(element, state, false);
    this.armStableTimer(element, state);
  }

  private armStableTimer(element: HTMLElement, state: MessageState): void {
    if (state.timer !== null) window.clearTimeout(state.timer);
    state.timer = window.setTimeout(() => this.finalize(element, state), this.timings.stableMs);
  }

  private finalize(element: HTMLElement, state: MessageState): void {
    state.timer = null;
    if (!this.running) return;
    if (this.adapter.isGenerating() && state.deferrals < MAX_COMPLETION_DEFERRALS) {
      state.deferrals += 1;
      this.armStableTimer(element, state);
      return;
    }
    if (state.completedText === state.lastText) return;
    state.completedText = state.lastText;
    this.emit(element, state, true);
  }

  private emit(element: HTMLElement, state: MessageState, complete: boolean): void {
    this.callbacks.onResponse?.({
      messageId: state.id,
      text: state.lastText,
      complete,
      live: state.firstSeenLive || state.grew,
      element,
    });
  }
}