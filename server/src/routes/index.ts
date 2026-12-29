import { Router } from 'express';
import { createAuthenticate } from '../auth/authenticate.js';
import { createAuthRouter } from '../auth/auth.routes.js';
import { createRateLimiter } from '../middleware/rate-limit.js';
import type { AppDependencies } from '../types/app-dependencies.js';
import { healthRouter } from './health.js';

export function createApiRouter(
  dependencies: AppDependencies = {},
  apiPrefix: string = '/api/v1',
): Router {
  const router = Router();

  router.use(createRateLimiter());
  router.use('/health', healthRouter);

  if (dependencies.db && dependencies.jwtService && dependencies.authService) {
    const authenticate = createAuthenticate(dependencies.db, dependencies.jwtService);
    router.use(
      '/auth',
      createAuthRouter({
        authService: dependencies.authService,
        authenticate,
        secureCookies: dependencies.secureCookies ?? false,
        cookiePath: `${apiPrefix}/auth`,
      }),
    );
  }

  return router;
}
