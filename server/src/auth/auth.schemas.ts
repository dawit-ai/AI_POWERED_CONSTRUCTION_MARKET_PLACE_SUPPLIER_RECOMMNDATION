import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
  .regex(/\d/, 'Password must contain at least one number.');

const emailSchema = z.email().max(320);

export const registerBuyerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(5).max(32),
});

export const registerSupplierSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  ownerName: z.string().trim().min(1).max(160),
  businessName: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(5).max(32),
  addressDescription: z.string().trim().min(5).max(2000),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  tin: z.string().trim().min(1).max(64),
  licenseNumber: z.string().trim().min(1).max(120),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(20),
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  newPassword: passwordSchema,
});
