import { existsSync } from 'node:fs';
import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import type { Database } from '../db/client.js';
import { requireApprovedSupplier, requireRole } from '../middleware/authorize.js';
import { getValidated, validateRequest } from '../middleware/validate.js';
import {
  resolvePublicCatalogPath,
  validateUpload,
  type StoragePaths,
} from '../services/storage-service.js';
import { AppError } from '../utils/app-error.js';
import { successResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  activateOffer,
  approveProposal,
  archiveMaterial,
  createCategory,
  createMaterial,
  createOffer,
  createProposal,
  deactivateOffer,
  getMaterialImage,
  listCategories,
  listMaterials,
  listProposals,
  listPublicOffers,
  listSupplierOffers,
  listSupplierProposals,
  rejectProposal,
  restoreMaterial,
  updateCategory,
  updateMaterial,
  updateOffer,
  uploadMaterialImage,
} from './catalog-service.js';
import {
  adminMaterialsQuerySchema,
  categoryIdParamsSchema,
  createCategorySchema,
  createMaterialSchema,
  createOfferSchema,
  createProposalSchema,
  materialIdParamsSchema,
  offerIdParamsSchema,
  proposalsQuerySchema,
  proposalIdParamsSchema,
  publicMaterialsQuerySchema,
  rejectProposalSchema,
  updateCategorySchema,
  updateMaterialSchema,
  updateOfferSchema,
} from './catalog.schemas.js';

interface CatalogRouterOptions {
  db: Database;
  authenticate: RequestHandler;
  storagePaths: StoragePaths;
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

export function createPublicCatalogRouter(options: CatalogRouterOptions): Router {
  const router = Router();
  const { db, storagePaths } = options;

  router.get(
    '/categories',
    asyncHandler(async (_req, res) => {
      const rows = await listCategories(db);
      res.json(successResponse({ categories: rows }));
    }),
  );

  router.get(
    '/materials',
    validateRequest({ query: publicMaterialsQuerySchema }),
    asyncHandler(async (_req, res) => {
      const query = getValidated<{ search?: string; categoryId?: string }>(res, 'query');
      const rows = await listMaterials(db, { ...query, includeArchived: false });
      res.json(successResponse({ materials: rows }));
    }),
  );

  router.get(
    '/materials/:materialId/image',
    validateRequest({ params: materialIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { materialId } = getValidated<{ materialId: string }>(res, 'params');
      const material = await getMaterialImage(db, materialId);
      if (!material.imagePath) {
        throw new AppError(404, 'IMAGE_NOT_FOUND', 'Material image not found.');
      }
      const filePath = resolvePublicCatalogPath(storagePaths, material.imagePath);
      if (!existsSync(filePath)) {
        throw new AppError(404, 'IMAGE_NOT_FOUND', 'Material image file is missing.');
      }
      res.sendFile(filePath);
    }),
  );

  router.get(
    '/materials/:materialId/offers',
    validateRequest({ params: materialIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { materialId } = getValidated<{ materialId: string }>(res, 'params');
      const offers = await listPublicOffers(db, materialId);
      res.json(successResponse({ offers }));
    }),
  );

  return router;
}

export function createAdminCatalogRouter(options: CatalogRouterOptions): Router {
  const router = Router();
  const { db, authenticate, storagePaths } = options;

  router.use(authenticate, requireRole('admin'));

  router.get(
    '/categories',
    asyncHandler(async (_req, res) => {
      const rows = await listCategories(db);
      res.json(successResponse({ categories: rows }));
    }),
  );

  router.post(
    '/categories',
    validateRequest({ body: createCategorySchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof createCategory>[2]>(res, 'body');
      const category = await createCategory(db, res.locals.auth!.userId, input);
      res.status(201).json(successResponse({ category }));
    }),
  );

  router.patch(
    '/categories/:categoryId',
    validateRequest({ params: categoryIdParamsSchema, body: updateCategorySchema }),
    asyncHandler(async (_req, res) => {
      const { categoryId } = getValidated<{ categoryId: string }>(res, 'params');
      const input = getValidated<Parameters<typeof updateCategory>[3]>(res, 'body');
      const category = await updateCategory(db, res.locals.auth!.userId, categoryId, input);
      res.json(successResponse({ category }));
    }),
  );

  router.get(
    '/materials',
    validateRequest({ query: adminMaterialsQuerySchema }),
    asyncHandler(async (_req, res) => {
      const query = getValidated<{ search?: string; categoryId?: string }>(res, 'query');
      const rows = await listMaterials(db, { ...query, includeArchived: true });
      res.json(successResponse({ materials: rows }));
    }),
  );

  router.post(
    '/materials',
    validateRequest({ body: createMaterialSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof createMaterial>[2]>(res, 'body');
      const material = await createMaterial(db, res.locals.auth!.userId, input);
      res.status(201).json(successResponse({ material }));
    }),
  );

  router.patch(
    '/materials/:materialId',
    validateRequest({ params: materialIdParamsSchema, body: updateMaterialSchema }),
    asyncHandler(async (_req, res) => {
      const { materialId } = getValidated<{ materialId: string }>(res, 'params');
      const input = getValidated<Parameters<typeof updateMaterial>[3]>(res, 'body');
      const material = await updateMaterial(db, res.locals.auth!.userId, materialId, input);
      res.json(successResponse({ material }));
    }),
  );

  router.post(
    '/materials/:materialId/archive',
    validateRequest({ params: materialIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { materialId } = getValidated<{ materialId: string }>(res, 'params');
      const material = await archiveMaterial(db, res.locals.auth!.userId, materialId);
      res.json(successResponse({ material }));
    }),
  );

  router.post(
    '/materials/:materialId/restore',
    validateRequest({ params: materialIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { materialId } = getValidated<{ materialId: string }>(res, 'params');
      const material = await restoreMaterial(db, res.locals.auth!.userId, materialId);
      res.json(successResponse({ material }));
    }),
  );

  router.post(
    '/materials/:materialId/image',
    validateRequest({ params: materialIdParamsSchema }),
    imageUpload.single('image'),
    asyncHandler(async (req, res) => {
      const { materialId } = getValidated<{ materialId: string }>(res, 'params');
      if (!req.file) {
        throw new AppError(400, 'IMAGE_REQUIRED', 'A catalog image file is required.');
      }
      const validation = validateUpload('catalog_image', req.file.mimetype, req.file.size);
      if (!validation.valid) {
        throw new AppError(400, 'INVALID_UPLOAD', validation.reason ?? 'Invalid catalog image.');
      }
      const material = await uploadMaterialImage(
        db,
        storagePaths,
        res.locals.auth!.userId,
        materialId,
        { buffer: req.file.buffer, mimeType: req.file.mimetype },
      );
      res.status(201).json(successResponse({ material }));
    }),
  );

  router.get(
    '/proposals',
    validateRequest({ query: proposalsQuerySchema }),
    asyncHandler(async (_req, res) => {
      const query = getValidated<{ status?: 'pending' | 'approved' | 'rejected' }>(res, 'query');
      const proposals = await listProposals(db, query.status);
      res.json(successResponse({ proposals }));
    }),
  );

  router.post(
    '/proposals/:proposalId/approve',
    validateRequest({ params: proposalIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { proposalId } = getValidated<{ proposalId: string }>(res, 'params');
      const material = await approveProposal(db, res.locals.auth!.userId, proposalId);
      res.json(successResponse({ material }));
    }),
  );

  router.post(
    '/proposals/:proposalId/reject',
    validateRequest({ params: proposalIdParamsSchema, body: rejectProposalSchema }),
    asyncHandler(async (_req, res) => {
      const { proposalId } = getValidated<{ proposalId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      const proposal = await rejectProposal(db, res.locals.auth!.userId, proposalId, reason);
      res.json(successResponse({ proposal }));
    }),
  );

  return router;
}

export function createSupplierCatalogRouter(options: CatalogRouterOptions): Router {
  const router = Router();
  const { db, authenticate } = options;

  router.use(authenticate, requireRole('supplier'));

  router.get(
    '/me/material-proposals',
    asyncHandler(async (_req, res) => {
      const proposals = await listSupplierProposals(db, res.locals.auth!.userId);
      res.json(successResponse({ proposals }));
    }),
  );

  router.post(
    '/me/material-proposals',
    requireApprovedSupplier,
    validateRequest({ body: createProposalSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof createProposal>[2]>(res, 'body');
      const proposal = await createProposal(db, res.locals.auth!.userId, input);
      res.status(201).json(successResponse({ proposal }));
    }),
  );

  router.get(
    '/me/offers',
    asyncHandler(async (_req, res) => {
      const offers = await listSupplierOffers(db, res.locals.auth!.userId);
      res.json(successResponse({ offers }));
    }),
  );

  router.post(
    '/me/offers',
    requireApprovedSupplier,
    validateRequest({ body: createOfferSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof createOffer>[2]>(res, 'body');
      const offer = await createOffer(db, res.locals.auth!.userId, input);
      res.status(201).json(successResponse({ offer }));
    }),
  );

  router.patch(
    '/me/offers/:offerId',
    requireApprovedSupplier,
    validateRequest({ params: offerIdParamsSchema, body: updateOfferSchema }),
    asyncHandler(async (_req, res) => {
      const { offerId } = getValidated<{ offerId: string }>(res, 'params');
      const input = getValidated<Parameters<typeof updateOffer>[3]>(res, 'body');
      const offer = await updateOffer(db, res.locals.auth!.userId, offerId, input);
      res.json(successResponse({ offer }));
    }),
  );

  router.post(
    '/me/offers/:offerId/deactivate',
    requireApprovedSupplier,
    validateRequest({ params: offerIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { offerId } = getValidated<{ offerId: string }>(res, 'params');
      const offer = await deactivateOffer(db, res.locals.auth!.userId, offerId);
      res.json(successResponse({ offer }));
    }),
  );

  router.post(
    '/me/offers/:offerId/activate',
    requireApprovedSupplier,
    validateRequest({ params: offerIdParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { offerId } = getValidated<{ offerId: string }>(res, 'params');
      const offer = await activateOffer(db, res.locals.auth!.userId, offerId);
      res.json(successResponse({ offer }));
    }),
  );

  return router;
}
