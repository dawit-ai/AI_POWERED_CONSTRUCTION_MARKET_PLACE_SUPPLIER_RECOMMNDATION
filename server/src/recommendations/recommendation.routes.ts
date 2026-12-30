import { Router, type RequestHandler } from 'express';
import { requireRole } from '../middleware/authorize.js';
import { getValidated, validateRequest } from '../middleware/validate.js';
import { AppError } from '../utils/app-error.js';
import { successResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import { recommendationRequestSchema } from './recommendation.schemas.js';
import type { RecommendationService } from './recommendation-service.js';

interface RecommendationRouterOptions {
  service?: RecommendationService;
  authenticate: RequestHandler;
}

export function createRecommendationRouter(options: RecommendationRouterOptions): Router {
  const router = Router();
  const { service, authenticate } = options;

  router.use(authenticate, requireRole('buyer'));

  router.post(
    '/',
    validateRequest({ body: recommendationRequestSchema }),
    asyncHandler(async (_req, res) => {
      if (!service) {
        throw new AppError(
          503,
          'RECOMMENDATIONS_DISABLED',
          'Recommendations will be enabled after OpenRouteService delivery estimation is integrated in Phase 9.',
        );
      }

      const input = getValidated<Parameters<RecommendationService['recommend']>[0]>(
        res,
        'body',
      );
      const result = await service.recommend({
        ...input,
        buyerId: res.locals.auth!.userId,
      });
      res.json(successResponse(result));
    }),
  );

  return router;
}
