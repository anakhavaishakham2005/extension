import { z } from 'zod';

export const LimitsSchema = z.object({
  /** 0 = no limit */
  dailyMinutes: z.number().int().min(0).max(1440),
  /** 0 = no limit */
  dailyPrompts: z.number().int().min(0).max(10_000),
});

export const SettingsSchema = z.object({
  enabledPlatforms: z.object({
    chatgpt: z.boolean(),
    claude: z.boolean(),
    gemini: z.boolean(),
  }),
  limits: LimitsSchema.default({ dailyMinutes: 0, dailyPrompts: 0 }),
});

export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  enabledPlatforms: { chatgpt: true, claude: true, gemini: true },
  limits: { dailyMinutes: 0, dailyPrompts: 0 },
};