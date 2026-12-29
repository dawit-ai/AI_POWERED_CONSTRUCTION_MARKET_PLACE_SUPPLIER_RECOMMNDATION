import './src/config/network.js';
import { defineConfig } from 'drizzle-kit';
import { loadEnvironmentFiles } from './src/config/load-env.js';

loadEnvironmentFiles();

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url:
      process.env.DATABASE_URL_UNPOOLED ??
      process.env.DATABASE_URL ??
      'postgresql://postgres:postgres@localhost:5432/construction_marketplace',
  },
  strict: true,
  verbose: true,
});
