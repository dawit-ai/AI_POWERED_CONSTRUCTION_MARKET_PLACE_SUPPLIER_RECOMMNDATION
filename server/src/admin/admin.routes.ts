import { existsSync } from 'node:fs';
import { Router, type RequestHandler } from 'express';
import { requireRole } from '../middleware/authorize.js';
import { getValidated, validateRequest } from '../middleware/validate.js';
import type { Database } from '../db/client.js';
import { resolvePrivateLicensePath, type StoragePaths } from '../services/storage-service.js';
import { AppError } from '../utils/app-error.js';
import { successResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  approveSupplier,
  deactivateUser,
  getSupplierLicenseForAdmin,
  grantFulfillmentAccess,
  listAuditLogs,
  listSuppliers,
  listUsers,
  reactivateUser,
  rejectSupplier,
  revokeFulfillmentAccess,
  suspendUser,
} from './admin-service.js';
import {
  auditLogsQuerySchema,
  listSuppliersQuerySchema,
  listUsersQuerySchema,
  reasonSchema,
  supplierParamsSchema,
  userParamsSchema,
} from './admin.schemas.js';

interface AdminRouterOptions {
  db: Database;
  authenticate: RequestHandler;
  storagePaths: StoragePaths;
}

export function createAdminRouter(options: AdminRouterOptions): Router {
  const router = Router();
  const { db, authenticate, storagePaths } = options;

  router.use(authenticate, requireRole('admin'));

  router.get(
    '/suppliers',
    validateRequest({ query: listSuppliersQuerySchema }),
    asyncHandler(async (_req, res) => {
      const query = getValidated<{ status?: 'pending' | 'approved' | 'rejected' }>(res, 'query');
      const suppliers = await listSuppliers(db, query.status);
      res.json(successResponse({ suppliers }));
    }),
  );

  router.post(
    '/suppliers/:supplierId/approve',
    validateRequest({ params: supplierParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { supplierId } = getValidated<{ supplierId: string }>(res, 'params');
      const supplier = await approveSupplier(db, res.locals.auth!.userId, supplierId);
      res.json(successResponse({ supplier }));
    }),
  );

  router.post(
    '/suppliers/:supplierId/reject',
    validateRequest({ params: supplierParamsSchema, body: reasonSchema }),
    asyncHandler(async (_req, res) => {
      const { supplierId } = getValidated<{ supplierId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      const supplier = await rejectSupplier(db, res.locals.auth!.userId, supplierId, reason);
      res.json(successResponse({ supplier }));
    }),
  );

  router.get(
    '/suppliers/:supplierId/license',
    validateRequest({ params: supplierParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { supplierId } = getValidated<{ supplierId: string }>(res, 'params');
      const document = await getSupplierLicenseForAdmin(db, res.locals.auth!.userId, supplierId);
      const filePath = resolvePrivateLicensePath(storagePaths, document.storedPath);

      if (!existsSync(filePath)) {
        throw new AppError(404, 'LICENSE_NOT_FOUND', 'The business license file is missing.');
      }

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', 'inline');
      res.sendFile(filePath);
    }),
  );

  router.post(
    '/suppliers/:supplierId/fulfillment-access',
    validateRequest({ params: supplierParamsSchema, body: reasonSchema }),
    asyncHandler(async (_req, res) => {
      const { supplierId } = getValidated<{ supplierId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      const grant = await grantFulfillmentAccess(
        db,
        res.locals.auth!.userId,
        supplierId,
        reason,
      );
      res.json(successResponse({ grant }));
    }),
  );

  router.delete(
    '/suppliers/:supplierId/fulfillment-access',
    validateRequest({ params: supplierParamsSchema, body: reasonSchema }),
    asyncHandler(async (_req, res) => {
      const { supplierId } = getValidated<{ supplierId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      await revokeFulfillmentAccess(db, res.locals.auth!.userId, supplierId, reason);
      res.json(successResponse({ success: true }));
    }),
  );

  router.get(
    '/users',
    validateRequest({ query: listUsersQuerySchema }),
    asyncHandler(async (_req, res) => {
      const query = getValidated<{
        role?: 'buyer' | 'supplier' | 'admin';
        status?: 'pending_verification' | 'active' | 'suspended' | 'deactivated';
      }>(res, 'query');
      const users = await listUsers(db, query);
      res.json(successResponse({ users }));
    }),
  );

  router.post(
    '/users/:userId/suspend',
    validateRequest({ params: userParamsSchema, body: reasonSchema }),
    asyncHandler(async (_req, res) => {
      const { userId } = getValidated<{ userId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      const user = await suspendUser(db, res.locals.auth!.userId, userId, reason);
      res.json(successResponse({ user }));
    }),
  );

  router.post(
    '/users/:userId/reactivate',
    validateRequest({ params: userParamsSchema, body: reasonSchema }),
    asyncHandler(async (_req, res) => {
      const { userId } = getValidated<{ userId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      const user = await reactivateUser(db, res.locals.auth!.userId, userId, reason);
      res.json(successResponse({ user }));
    }),
  );

  router.post(
    '/users/:userId/deactivate',
    validateRequest({ params: userParamsSchema, body: reasonSchema }),
    asyncHandler(async (_req, res) => {
      const { userId } = getValidated<{ userId: string }>(res, 'params');
      const { reason } = getValidated<{ reason: string }>(res, 'body');
      const user = await deactivateUser(db, res.locals.auth!.userId, userId, reason);
      res.json(successResponse({ user }));
    }),
  );

  router.get(
    '/audit-logs',
    validateRequest({ query: auditLogsQuerySchema }),
    asyncHandler(async (_req, res) => {
      const query = getValidated<{ page: number; limit: number }>(res, 'query');
      const result = await listAuditLogs(db, query);
      res.json(
        successResponse(
          { logs: result.logs },
          { page: query.page, limit: query.limit, total: result.total },
        ),
      );
    }),
  );

  return router;
}
