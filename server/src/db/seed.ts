import '../config/network.js';
import { pathToFileURL } from 'node:url';
import { loadEnvironmentFiles } from '../config/load-env.js';
import { DEFAULT_SYSTEM_SETTINGS } from '../config/system-settings.js';
import { createDatabase, type Database } from './client.js';
import { systemSettings } from './schema/index.js';

loadEnvironmentFiles();

export async function seedSystemSettings(db: Database): Promise<void> {
  for (const setting of DEFAULT_SYSTEM_SETTINGS) {
    await db
      .insert(systemSettings)
      .values({
        key: setting.key,
        value: setting.value,
        description: setting.description,
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: setting.value,
          description: setting.description,
          updatedAt: new Date(),
        },
      });
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL or DATABASE_URL_UNPOOLED is required to run the seed.');
  }

  const { db, pool } = createDatabase(databaseUrl);
  try {
    await seedSystemSettings(db);
    console.info('Seeded default system settings.');
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
