import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { requireRole } from '../middleware/authorize.js';
import { getValidated, validateRequest } from '../middleware/validate.js';
import { validateUpload, type StoragePaths } from '../services/storage-service.js';
import type { Database } from '../db/client.js';
import { AppError } from '../utils/app-error.js';
import { successResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  getBuyerProfile,
  getSupplierProfile,
  resubmitSupplierProfile,
  saveSupplierLicense,
  updateBuyerProfile,
  updateSupplierLocation,
  updateSupplierProfile,
} from './profile-service.js';
import {
  updateBuyerProfileSchema,
  updateSupplierLocationSchema,
  updateSupplierProfileSchema,
} from './profile.schemas.js';

interface ProfileRouterOptions {
  db: Database;
  authenticate: RequestHandler;
  storagePaths: StoragePaths;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

export function createBuyerProfileRouter(options: ProfileRouterOptions): Router {
  const router = Router();
  const { db, authenticate } = options;

  router.use(authenticate, requireRole('buyer'));

  router.get(
    '/me',
    asyncHandler(async (_req, res) => {
      const profile = await getBuyerProfile(db, res.locals.auth!.userId);
      res.json(successResponse({ profile }));
    }),
  );

  router.patch(
    '/me',
    validateRequest({ body: updateBuyerProfileSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof updateBuyerProfile>[2]>(res, 'body');
      const profile = await updateBuyerProfile(db, res.locals.auth!.userId, input);
      res.json(successResponse({ profile }));
    }),
  );

  return router;
}

export function createSupplierProfileRouter(options: ProfileRouterOptions): Router {
  const router = Router();
  const { db, authenticate, storagePaths } = options;

  router.use(authenticate, requireRole('supplier'));

  router.get(
    '/me',
    asyncHandler(async (_req, res) => {
      const result = await getSupplierProfile(db, res.locals.auth!.userId);
      res.json(successResponse(result));
    }),
  );

  router.patch(
    '/me',
    validateRequest({ body: updateSupplierProfileSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof updateSupplierProfile>[2]>(res, 'body');
      const profile = await updateSupplierProfile(db, res.locals.auth!.userId, input);
      res.json(successResponse({ profile }));
    }),
  );

  router.patch(
    '/me/location',
    validateRequest({ body: updateSupplierLocationSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof updateSupplierLocation>[2]>(res, 'body');
      const profile = await updateSupplierLocation(db, res.locals.auth!.userId, input);
      res.json(successResponse({ profile }));
    }),
  );

  router.post(
    '/me/license',
    upload.single('license'),
    asyncHandler(async (req, res) => {
      if (!req.file) {
        throw new AppError(400, 'LICENSE_REQUIRED', 'A business license file is required.');
      }

      const validation = validateUpload(
        'business_license',
        req.file.mimetype,
        req.file.size,
      );

      if (!validation.valid) {
        throw new AppError(
          400,
          'INVALID_UPLOAD',
          validation.reason ?? 'The uploaded file is not valid.',
        );
      }

      const document = await saveSupplierLicense(db, storagePaths, res.locals.auth!.userId, {
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        originalFileName: req.file.originalname,
      });

      res.status(201).json(successResponse({ document }));
    }),
  );

  router.post(
    '/me/resubmit',
    asyncHandler(async (_req, res) => {
      const result = await resubmitSupplierProfile(db, res.locals.auth!.userId);
      res.json(successResponse(result));
    }),
  );

  return router;
}
