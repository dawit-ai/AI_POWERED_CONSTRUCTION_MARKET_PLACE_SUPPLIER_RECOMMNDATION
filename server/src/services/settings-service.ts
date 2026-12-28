import { z } from 'zod';
import { DEFAULT_SYSTEM_SETTINGS, SYSTEM_SETTING_KEYS } from '../config/system-settings.js';
import type { Database } from '../db/client.js';
import { systemSettings } from '../db/schema/index.js';

const systemSettingsSchema = z.object({
  deliveryBufferMinutes: z.number().int().nonnegative(),
  deliveryFallbackSpeedKmh: z.number().positive(),
  deliveryTodayCutoff: z.string().regex(/^\d{2}:\d{2}$/),
  notificationRetentionDays: z.number().int().positive(),
});

export type SystemSettings = z.infer<typeof systemSettingsSchema>;

export interface SystemSettingRow {
  key: string;
  value: unknown;
}

export function parseSystemSettings(rows: SystemSettingRow[]): SystemSettings {
  const values = new Map<string, unknown>(
    DEFAULT_SYSTEM_SETTINGS.map((setting) => [setting.key, setting.value]),
  );

  for (const row of rows) {
    values.set(row.key, row.value);
  }

  return systemSettingsSchema.parse({
    deliveryBufferMinutes: values.get(SYSTEM_SETTING_KEYS.deliveryBufferMinutes),
    deliveryFallbackSpeedKmh: values.get(SYSTEM_SETTING_KEYS.deliveryFallbackSpeedKmh),
    deliveryTodayCutoff: values.get(SYSTEM_SETTING_KEYS.deliveryTodayCutoff),
    notificationRetentionDays: values.get(SYSTEM_SETTING_KEYS.notificationRetentionDays),
  });
}

export async function getSystemSettings(db: Database): Promise<SystemSettings> {
  const rows = await db
    .select({ key: systemSettings.key, value: systemSettings.value })
    .from(systemSettings);

  return parseSystemSettings(rows);
}
