import { Router } from 'express';
import { SERVICE_NAME, SERVICE_VERSION } from '../config/app-info.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({
    data: {
      status: 'ok',
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      timestamp: new Date().toISOString(),
    },
  });
});
