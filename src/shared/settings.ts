import { z } from 'zod';

export const SettingsSchema = z.object({
  enabledPlatforms: z.object({
    chatgpt: z.boolean(),
    claude: z.boolean(),
    gemini: z.boolean(),
  }),
});

export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  enabledPlatforms: { chatgpt: true, claude: true, gemini: true },
};