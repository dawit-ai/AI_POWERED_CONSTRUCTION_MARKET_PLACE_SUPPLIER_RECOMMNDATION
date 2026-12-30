import { z } from 'zod';

export const recommendationRequestSchema = z.object({
  materialId: z.uuid(),
  quantity: z.number().positive(),
  addressId: z.uuid(),
  deliveryRequirement: z.enum(['asap', 'today', 'scheduled']).default('asap'),
  requestedDeliveryDate: z.string().optional(),
  deliveryWindowStartAt: z.coerce.date().optional(),
  deliveryWindowEndAt: z.coerce.date().optional(),
});
