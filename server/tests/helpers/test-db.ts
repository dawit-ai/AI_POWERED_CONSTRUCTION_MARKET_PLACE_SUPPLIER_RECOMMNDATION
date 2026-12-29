import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Database } from '../../src/db/client.js';

export async function createTestDatabase(): Promise<{ client: PGlite; db: Database }> {
  const client = new PGlite();
  const pgliteDb = drizzle(client);
  await migrate(pgliteDb, { migrationsFolder: './src/db/migrations' });
  return { client, db: pgliteDb as unknown as Database };
}
