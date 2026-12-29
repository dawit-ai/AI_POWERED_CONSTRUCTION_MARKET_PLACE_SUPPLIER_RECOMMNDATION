import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { requestId } from './middleware/request-id.js';
import { requestLogger } from './middleware/request-logger.js';
import { createApiRouter } from './routes/index.js';
import type { AppDependencies } from './types/app-dependencies.js';

export interface AppConfig {
  apiPrefix: string;
  clientOrigin: string;
  logRequests?: boolean;
}

export function createApp(config: AppConfig, dependencies: AppDependencies = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(requestId);

  if (config.logRequests) {
    app.use(requestLogger);
  }

  app.use(config.apiPrefix, createApiRouter(dependencies, config.apiPrefix));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
