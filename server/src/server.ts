import './config/network.js';
import { createApp } from './app.js';
import { AuthService } from './auth/auth-service.js';
import { JwtService } from './auth/jwt-service.js';
import { SERVICE_NAME } from './config/app-info.js';
import { loadEnv } from './config/env.js';
import { loadEnvironmentFiles } from './config/load-env.js';
import { createDatabase } from './db/client.js';

loadEnvironmentFiles();

const env = loadEnv();
const { db, pool } = createDatabase(env.DATABASE_URL);
const jwtService = new JwtService(env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET);
const authService = new AuthService({
  db,
  jwtService,
  demoMode: env.DEMO_MODE,
  clientOrigin: env.CLIENT_ORIGIN,
});

const app = createApp(
  {
    apiPrefix: env.API_PREFIX,
    clientOrigin: env.CLIENT_ORIGIN,
    logRequests: env.NODE_ENV !== 'test',
  },
  {
    db,
    jwtService,
    authService,
    secureCookies: env.NODE_ENV === 'production',
  },
);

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
    void pool
      .end()
      .catch(() => undefined)
      .finally(() => process.exit(0));
  });

  setTimeout(() => {
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
