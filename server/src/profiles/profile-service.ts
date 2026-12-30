import { and, desc, eq, gt } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import {
  buyerProfiles,
  fulfillmentAccessGrants,
  supplierDocuments,
  supplierProfiles,
} from '../db/schema/index.js';
import {
  savePrivateLicense,
  type StoragePaths,
} from '../services/storage-service.js';
import { AppError } from '../utils/app-error.js';

type BuyerProfileRow = typeof buyerProfiles.$inferSelect;
type SupplierProfileRow = typeof supplierProfiles.$inferSelect;
type SupplierDocumentRow = typeof supplierDocuments.$inferSelect;

export interface UpdateBuyerProfileInput {
  fullName: string;
  phone: string;
}

export interface UpdateSupplierProfileInput {
  ownerName: string;
  businessName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
  tin: string;
  licenseNumber: string;
  maxDeliveryRadiusKm: number | null;
  deliveryFee: number;
  freeDeliveryThreshold: number | null;
}

export interface UpdateSupplierLocationInput {
  latitude: number;
  longitude: number;
  maxDeliveryRadiusKm: number | null;
}

export interface SupplierProfileView {
  userId: string;
  ownerName: string;
  businessName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
  tin: string;
  licenseNumber: string;
  maxDeliveryRadiusKm: number | null;
  deliveryFee: number;
  freeDeliveryThreshold: number | null;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
  submittedAt: Date;
  approvedAt: Date | null;
  rejectedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupplierDocumentView {
  id: string;
  documentType: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  validationStatus: 'pending' | 'valid' | 'invalid';
  rejectionReason: string | null;
  uploadedAt: Date;
}

export interface SupplierProfileResponse {
  profile: SupplierProfileView;
  currentLicense: SupplierDocumentView | null;
  activeFulfillmentGrant: {
    id: string;
    grantedAt: Date;
    expiresAt: Date;
    reason: string;
  } | null;
}

function toSupplierProfileView(row: SupplierProfileRow): SupplierProfileView {
  return {
    ...row,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    maxDeliveryRadiusKm: row.maxDeliveryRadiusKm === null ? null : Number(row.maxDeliveryRadiusKm),
    deliveryFee: Number(row.deliveryFee),
    freeDeliveryThreshold:
      row.freeDeliveryThreshold === null ? null : Number(row.freeDeliveryThreshold),
  };
}

function toSupplierDocumentView(row: SupplierDocumentRow): SupplierDocumentView {
  return {
    id: row.id,
    documentType: row.documentType,
    originalFileName: row.originalFileName,
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    validationStatus: row.validationStatus,
    rejectionReason: row.rejectionReason,
    uploadedAt: row.uploadedAt,
  };
}

export async function getBuyerProfile(db: Database, userId: string): Promise<BuyerProfileRow> {
  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'Buyer profile not found.');
  }

  return profile;
}

export async function updateBuyerProfile(
  db: Database,
  userId: string,
  input: UpdateBuyerProfileInput,
): Promise<BuyerProfileRow> {
  const [profile] = await db
    .update(buyerProfiles)
    .set({
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      updatedAt: new Date(),
    })
    .where(eq(buyerProfiles.userId, userId))
    .returning();

  if (!profile) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'Buyer profile not found.');
  }

  return profile;
}

export async function getLatestSupplierDocument(
  db: Database,
  supplierId: string,
): Promise<SupplierDocumentRow | null> {
  const [document] = await db
    .select()
    .from(supplierDocuments)
    .where(eq(supplierDocuments.supplierId, supplierId))
    .orderBy(desc(supplierDocuments.uploadedAt))
    .limit(1);

  return document ?? null;
}

export async function getSupplierProfile(
  db: Database,
  supplierId: string,
): Promise<SupplierProfileResponse> {
  const [profile] = await db
    .select()
    .from(supplierProfiles)
    .where(eq(supplierProfiles.userId, supplierId))
    .limit(1);

  if (!profile) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'Supplier profile not found.');
  }

  const currentLicense = await getLatestSupplierDocument(db, supplierId);
  const [grant] = await db
    .select()
    .from(fulfillmentAccessGrants)
    .where(
      and(
        eq(fulfillmentAccessGrants.supplierId, supplierId),
        eq(fulfillmentAccessGrants.status, 'active'),
        gt(fulfillmentAccessGrants.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(fulfillmentAccessGrants.expiresAt))
    .limit(1);

  return {
    profile: toSupplierProfileView(profile),
    currentLicense: currentLicense ? toSupplierDocumentView(currentLicense) : null,
    activeFulfillmentGrant: grant
      ? {
          id: grant.id,
          grantedAt: grant.grantedAt,
          expiresAt: grant.expiresAt,
          reason: grant.reason,
        }
      : null,
  };
}

export async function updateSupplierProfile(
  db: Database,
  supplierId: string,
  input: UpdateSupplierProfileInput,
): Promise<SupplierProfileView> {
  const [profile] = await db
    .update(supplierProfiles)
    .set({
      ownerName: input.ownerName.trim(),
      businessName: input.businessName.trim(),
      phone: input.phone.trim(),
      addressDescription: input.addressDescription.trim(),
      latitude: String(input.latitude),
      longitude: String(input.longitude),
      tin: input.tin.trim(),
      licenseNumber: input.licenseNumber.trim(),
      maxDeliveryRadiusKm:
        input.maxDeliveryRadiusKm === null ? null : String(input.maxDeliveryRadiusKm),
      deliveryFee: String(input.deliveryFee),
      freeDeliveryThreshold:
        input.freeDeliveryThreshold === null ? null : String(input.freeDeliveryThreshold),
      updatedAt: new Date(),
    })
    .where(eq(supplierProfiles.userId, supplierId))
    .returning();

  if (!profile) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'Supplier profile not found.');
  }

  return toSupplierProfileView(profile);
}

export async function updateSupplierLocation(
  db: Database,
  supplierId: string,
  input: UpdateSupplierLocationInput,
): Promise<SupplierProfileView> {
  const [profile] = await db
    .update(supplierProfiles)
    .set({
      latitude: String(input.latitude),
      longitude: String(input.longitude),
      maxDeliveryRadiusKm:
        input.maxDeliveryRadiusKm === null ? null : String(input.maxDeliveryRadiusKm),
      updatedAt: new Date(),
    })
    .where(eq(supplierProfiles.userId, supplierId))
    .returning();

  if (!profile) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'Supplier profile not found.');
  }

  return toSupplierProfileView(profile);
}

export async function saveSupplierLicense(
  db: Database,
  storagePaths: StoragePaths,
  supplierId: string,
  file: { buffer: Buffer; mimeType: string; originalFileName: string },
): Promise<SupplierDocumentView> {
  const stored = savePrivateLicense(storagePaths, file);

  const [document] = await db
    .insert(supplierDocuments)
    .values({
      supplierId,
      documentType: 'business_license',
      originalFileName: file.originalFileName.slice(0, 255),
      storedPath: stored.storedPath,
      mimeType: file.mimeType,
      fileSizeBytes: stored.fileSizeBytes,
      validationStatus: 'pending',
    })
    .returning();

  if (!document) {
    throw new AppError(500, 'LICENSE_UPLOAD_FAILED', 'Unable to save the business license.');
  }

  return toSupplierDocumentView(document);
}

export async function resubmitSupplierProfile(
  db: Database,
  supplierId: string,
): Promise<SupplierProfileResponse> {
  const [profile] = await db
    .select()
    .from(supplierProfiles)
    .where(eq(supplierProfiles.userId, supplierId))
    .limit(1);

  if (!profile) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'Supplier profile not found.');
  }
  if (profile.approvalStatus !== 'rejected') {
    throw new AppError(
      409,
      'INVALID_APPROVAL_STATE',
      'Only rejected supplier applications can be resubmitted.',
    );
  }

  const document = await getLatestSupplierDocument(db, supplierId);
  if (!document) {
    throw new AppError(409, 'LICENSE_REQUIRED', 'Upload a business license before resubmitting.');
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(supplierProfiles)
      .set({
        approvalStatus: 'pending',
        rejectionReason: null,
        rejectedAt: null,
        submittedAt: now,
        updatedAt: now,
      })
      .where(eq(supplierProfiles.userId, supplierId));

    await tx
      .update(supplierDocuments)
      .set({
        validationStatus: 'pending',
        reviewedByUserId: null,
        reviewedAt: null,
        rejectionReason: null,
      })
      .where(eq(supplierDocuments.id, document.id));
  });

  return getSupplierProfile(db, supplierId);
}
