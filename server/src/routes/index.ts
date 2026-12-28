import { Router } from 'express';
import { createRateLimiter } from '../middleware/rate-limit.js';
import { healthRouter } from './health.js';

export function createApiRouter(): Router {
  const router = Router();

  router.use(createRateLimiter());
  router.use('/health', healthRouter);

  return router;
}
