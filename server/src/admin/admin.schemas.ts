import { z } from 'zod';

export const supplierStatusSchema = z.enum(['pending', 'approved', 'rejected']);
export const userRoleSchema = z.enum(['buyer', 'supplier', 'admin']);
export const accountStatusSchema = z.enum([
  'pending_verification',
  'active',
  'suspended',
  'deactivated',
]);

export const listSuppliersQuerySchema = z.object({
  status: supplierStatusSchema.optional(),
});

export const listUsersQuerySchema = z.object({
  role: userRoleSchema.optional(),
  status: accountStatusSchema.optional(),
});

export const supplierParamsSchema = z.object({
  supplierId: z.uuid(),
});

export const userParamsSchema = z.object({
  userId: z.uuid(),
});

export const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(1000),
});

export const auditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
