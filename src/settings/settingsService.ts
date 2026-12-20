import { DEFAULT_SETTINGS, SettingsSchema, type Settings } from '../shared/settings';

const STORAGE_KEY = 'settings';

export async function getSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const parsed = SettingsSchema.safeParse(stored[STORAGE_KEY]);
  return parsed.success ? parsed.data : structuredClone(DEFAULT_SETTINGS);
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const valid = SettingsSchema.parse(settings);
  await chrome.storage.local.set({ [STORAGE_KEY]: valid });
  return valid;
}