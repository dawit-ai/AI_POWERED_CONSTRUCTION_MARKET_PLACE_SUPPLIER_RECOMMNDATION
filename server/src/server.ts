import { createApp } from './app.js';
import { SERVICE_NAME } from './config/app-info.js';
import { loadEnv } from './config/env.js';
import { loadEnvironmentFiles } from './config/load-env.js';

loadEnvironmentFiles();

const env = loadEnv();
const app = createApp({
  apiPrefix: env.API_PREFIX,
  clientOrigin: env.CLIENT_ORIGIN,
  logRequests: env.NODE_ENV !== 'test',
});

const server = app.listen(env.PORT, () => {
  console.info(
    JSON.stringify({
      level: 'info',
      type: 'server_started',
      service: SERVICE_NAME,
      port: env.PORT,
      environment: env.NODE_ENV,
      apiPrefix: env.API_PREFIX,
      timestamp: new Date().toISOString(),
    }),
  );
});

function shutdown(signal: NodeJS.Signals): void {
  console.info(
    JSON.stringify({
      level: 'info',
      type: 'server_stopping',
      signal,
      timestamp: new Date().toISOString(),
    }),
  );

  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
