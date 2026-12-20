import type { Platform } from '../../shared/platform';
import { chatgptAdapter } from './chatgpt';
import { claudeAdapter } from './claude';
import { geminiAdapter } from './gemini';
import type { PlatformAdapter } from './types';

export function getAdapter(platform: Platform): PlatformAdapter {
  switch (platform) {
    case 'chatgpt':
      return chatgptAdapter;
    case 'claude':
      return claudeAdapter;
    case 'gemini':
      return geminiAdapter;
  }
}