import { z } from 'zod';

export const updateBuyerProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(5).max(32),
});

export const updateSupplierProfileSchema = z.object({
  ownerName: z.string().trim().min(1).max(160),
  businessName: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(5).max(32),
  addressDescription: z.string().trim().min(5).max(2000),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  tin: z.string().trim().min(1).max(64),
  licenseNumber: z.string().trim().min(1).max(120),
  maxDeliveryRadiusKm: z.number().positive().nullable(),
  deliveryFee: z.number().nonnegative(),
  freeDeliveryThreshold: z.number().nonnegative().nullable(),
});

export const updateSupplierLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  maxDeliveryRadiusKm: z.number().positive().nullable(),
});
