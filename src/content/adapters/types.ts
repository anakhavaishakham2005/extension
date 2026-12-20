import type { Platform } from '../../shared/platform';

export interface PlatformAdapter {
  readonly platform: Platform;
  /** The prompt input element, or null if not found. */
  findInput(): HTMLElement | null;
  findSendButton(): HTMLElement | null;
  /** Assistant message containers, in document order. */
  findAssistantMessages(): HTMLElement[];
  /** True while the platform is generating a response. */
  isGenerating(): boolean;
  readInputText(input: HTMLElement): string;
  /** Replaces the whole input text. Returns true only if the result was verified. */
  writeInputText(input: HTMLElement, text: string): boolean;
}