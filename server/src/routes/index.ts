import { Router } from 'express';
import { createBuyerAddressRouter } from '../addresses/address.routes.js';
import { createAdminRouter } from '../admin/admin.routes.js';
import { createAuthenticate } from '../auth/authenticate.js';
import { createAuthRouter } from '../auth/auth.routes.js';
import {
  createAdminCatalogRouter,
  createPublicCatalogRouter,
  createSupplierCatalogRouter,
} from '../catalog/catalog.routes.js';
import { createRateLimiter } from '../middleware/rate-limit.js';
import {
  createBuyerProfileRouter,
  createSupplierProfileRouter,
} from '../profiles/profile.routes.js';
import { createRecommendationRouter } from '../recommendations/recommendation.routes.js';
import { getStoragePaths } from '../services/storage-service.js';
import type { AppDependencies } from '../types/app-dependencies.js';
import { healthRouter } from './health.js';

export function createApiRouter(
  dependencies: AppDependencies = {},
  apiPrefix: string = '/api/v1',
): Router {
  const router = Router();

  router.use(createRateLimiter());
  router.use('/health', healthRouter);

  if (dependencies.db && dependencies.jwtService) {
    const authenticate = createAuthenticate(dependencies.db, dependencies.jwtService);
    const storagePaths = dependencies.storagePaths ?? getStoragePaths();

    if (dependencies.authService) {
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

    const profileOptions = { db: dependencies.db, authenticate, storagePaths };
    const catalogOptions = { db: dependencies.db, authenticate, storagePaths };
    router.use('/buyers', createBuyerProfileRouter(profileOptions));
    router.use('/buyers', createBuyerAddressRouter({ db: dependencies.db, authenticate }));
    router.use('/suppliers', createSupplierProfileRouter(profileOptions));
    router.use('/suppliers', createSupplierCatalogRouter(catalogOptions));
    router.use('/catalog', createPublicCatalogRouter(catalogOptions));
    router.use('/admin/catalog', createAdminCatalogRouter(catalogOptions));
    router.use(
      '/recommendations',
      createRecommendationRouter({
        service: dependencies.recommendationService,
        authenticate,
      }),
    );
    router.use(
      '/admin',
      createAdminRouter({ db: dependencies.db, authenticate, storagePaths }),
    );
  }

  return router;
}
