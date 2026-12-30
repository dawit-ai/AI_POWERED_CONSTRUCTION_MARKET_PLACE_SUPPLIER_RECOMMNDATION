import { z } from 'zod';

export const addressBodySchema = z.object({
  label: z.string().trim().min(1).max(80),
  recipientName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(5).max(32),
  addressDescription: z.string().trim().min(5).max(2000),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  isDefault: z.boolean().optional(),
});

export const addressParamsSchema = z.object({
  addressId: z.uuid(),
});
