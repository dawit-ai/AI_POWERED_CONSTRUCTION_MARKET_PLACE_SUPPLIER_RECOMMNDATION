import { Router, type RequestHandler } from 'express';
import type { Database } from '../db/client.js';
import { requireRole } from '../middleware/authorize.js';
import { getValidated, validateRequest } from '../middleware/validate.js';
import { successResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  createBuyerAddress,
  deleteBuyerAddress,
  listBuyerAddresses,
  setDefaultBuyerAddress,
  updateBuyerAddress,
} from './address-service.js';
import { addressBodySchema, addressParamsSchema } from './address.schemas.js';

interface AddressRouterOptions {
  db: Database;
  authenticate: RequestHandler;
}

export function createBuyerAddressRouter(options: AddressRouterOptions): Router {
  const router = Router();
  const { db, authenticate } = options;

  router.use(authenticate, requireRole('buyer'));

  router.get(
    '/me/addresses',
    asyncHandler(async (_req, res) => {
      const addresses = await listBuyerAddresses(db, res.locals.auth!.userId);
      res.json(successResponse({ addresses }));
    }),
  );

  router.post(
    '/me/addresses',
    validateRequest({ body: addressBodySchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<typeof createBuyerAddress>[2]>(res, 'body');
      const address = await createBuyerAddress(db, res.locals.auth!.userId, input);
      res.status(201).json(successResponse({ address }));
    }),
  );

  router.patch(
    '/me/addresses/:addressId',
    validateRequest({ params: addressParamsSchema, body: addressBodySchema }),
    asyncHandler(async (_req, res) => {
      const { addressId } = getValidated<{ addressId: string }>(res, 'params');
      const input = getValidated<Parameters<typeof updateBuyerAddress>[3]>(res, 'body');
      const address = await updateBuyerAddress(db, res.locals.auth!.userId, addressId, input);
      res.json(successResponse({ address }));
    }),
  );

  router.delete(
    '/me/addresses/:addressId',
    validateRequest({ params: addressParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { addressId } = getValidated<{ addressId: string }>(res, 'params');
      await deleteBuyerAddress(db, res.locals.auth!.userId, addressId);
      res.json(successResponse({ success: true }));
    }),
  );

  router.post(
    '/me/addresses/:addressId/default',
    validateRequest({ params: addressParamsSchema }),
    asyncHandler(async (_req, res) => {
      const { addressId } = getValidated<{ addressId: string }>(res, 'params');
      const address = await setDefaultBuyerAddress(db, res.locals.auth!.userId, addressId);
      res.json(successResponse({ address }));
    }),
  );

  return router;
}
