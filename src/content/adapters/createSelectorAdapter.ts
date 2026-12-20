import type { Platform } from '../../shared/platform';
import {
  findInputHeuristically,
  queryAllFirstMatching,
  queryFirstVisible,
  readEditableText,
  replaceEditableText,
} from './dom';
import type { PlatformAdapter } from './types';

export interface SelectorConfig {
  platform: Platform;
  inputSelectors: readonly string[];
  sendButtonSelectors: readonly string[];
  assistantMessageSelectors: readonly string[];
  generatingSelectors: readonly string[];
}

export function createSelectorAdapter(config: SelectorConfig): PlatformAdapter {
  return {
    platform: config.platform,
    findInput: () => queryFirstVisible(config.inputSelectors) ?? findInputHeuristically(),
    findSendButton: () => queryFirstVisible(config.sendButtonSelectors),
    findAssistantMessages: () => queryAllFirstMatching(config.assistantMessageSelectors),
    isGenerating: () => queryFirstVisible(config.generatingSelectors) !== null,
    readInputText: readEditableText,
    writeInputText: replaceEditableText,
  };
}