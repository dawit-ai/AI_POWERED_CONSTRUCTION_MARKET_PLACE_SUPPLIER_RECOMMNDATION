import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export const createMaterialSchema = z.object({
  categoryId: z.uuid(),
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).nullable().optional(),
  unit: z.string().trim().min(1).max(32),
  brand: z.string().trim().max(120).nullable().optional(),
  grade: z.string().trim().max(120).nullable().optional(),
});

export const updateMaterialSchema = createMaterialSchema.partial();

export const createProposalSchema = z.object({
  categoryId: z.uuid(),
  proposedName: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).nullable().optional(),
  unit: z.string().trim().min(1).max(32),
  brand: z.string().trim().max(120).nullable().optional(),
  grade: z.string().trim().max(120).nullable().optional(),
});

export const createOfferSchema = z.object({
  materialId: z.uuid(),
  unitPrice: z.number().positive(),
  stockQuantity: z.number().nonnegative(),
  preparationMinutes: z.number().int().nonnegative(),
});

export const updateOfferSchema = z.object({
  unitPrice: z.number().positive().optional(),
  stockQuantity: z.number().nonnegative().optional(),
  preparationMinutes: z.number().int().nonnegative().optional(),
});

export const materialIdParamsSchema = z.object({
  materialId: z.uuid(),
});

export const offerIdParamsSchema = z.object({
  offerId: z.uuid(),
});

export const proposalIdParamsSchema = z.object({
  proposalId: z.uuid(),
});

export const categoryIdParamsSchema = z.object({
  categoryId: z.uuid(),
});

export const rejectProposalSchema = z.object({
  reason: z.string().trim().min(3).max(1000),
});

export const publicMaterialsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  categoryId: z.uuid().optional(),
});

export const adminMaterialsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  categoryId: z.uuid().optional(),
});

export const proposalsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});
