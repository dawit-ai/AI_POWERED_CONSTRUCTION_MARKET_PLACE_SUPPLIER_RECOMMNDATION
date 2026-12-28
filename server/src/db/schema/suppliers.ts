import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import {
  documentValidationStatusEnum,
  fulfillmentGrantStatusEnum,
  supplierApprovalStatusEnum,
} from './enums.js';

export const supplierProfiles = pgTable(
  'supplier_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'restrict' }),
    ownerName: varchar('owner_name', { length: 160 }).notNull(),
    businessName: varchar('business_name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    addressDescription: text('address_description').notNull(),
    latitude: numeric('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: numeric('longitude', { precision: 10, scale: 7 }).notNull(),
    tin: varchar('tin', { length: 64 }).notNull(),
    licenseNumber: varchar('license_number', { length: 120 }).notNull(),
    maxDeliveryRadiusKm: numeric('max_delivery_radius_km', { precision: 8, scale: 2 }),
    deliveryFee: numeric('delivery_fee', { precision: 14, scale: 2 }).notNull().default('0'),
    freeDeliveryThreshold: numeric('free_delivery_threshold', { precision: 14, scale: 2 }),
    approvalStatus: supplierApprovalStatusEnum('approval_status').notNull().default('pending'),
    rejectionReason: text('rejection_reason'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('supplier_profiles_approval_status_idx').on(table.approvalStatus),
    index('supplier_profiles_location_idx').on(table.latitude, table.longitude),
    check(
      'supplier_profiles_latitude_range',
      sql`${table.latitude} >= -90 AND ${table.latitude} <= 90`,
    ),
    check(
      'supplier_profiles_longitude_range',
      sql`${table.longitude} >= -180 AND ${table.longitude} <= 180`,
    ),
    check(
      'supplier_profiles_delivery_fee_non_negative',
      sql`${table.deliveryFee} >= 0`,
    ),
    check(
      'supplier_profiles_free_delivery_threshold_non_negative',
      sql`${table.freeDeliveryThreshold} IS NULL OR ${table.freeDeliveryThreshold} >= 0`,
    ),
    check(
      'supplier_profiles_radius_positive',
      sql`${table.maxDeliveryRadiusKm} IS NULL OR ${table.maxDeliveryRadiusKm} > 0`,
    ),
  ],
);

export const supplierDocuments = pgTable(
  'supplier_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    documentType: varchar('document_type', { length: 60 }).notNull().default('business_license'),
    originalFileName: varchar('original_file_name', { length: 255 }).notNull(),
    storedPath: text('stored_path').notNull(),
    mimeType: varchar('mime_type', { length: 120 }).notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    validationStatus: documentValidationStatusEnum('validation_status').notNull().default('pending'),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('supplier_documents_supplier_id_idx').on(table.supplierId),
    index('supplier_documents_validation_status_idx').on(table.validationStatus),
    check('supplier_documents_file_size_positive', sql`${table.fileSizeBytes} > 0`),
  ],
);

export const fulfillmentAccessGrants = pgTable(
  'fulfillment_access_grants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    grantedByUserId: uuid('granted_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: fulfillmentGrantStatusEnum('status').notNull().default('active'),
    reason: text('reason').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedByUserId: uuid('revoked_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
  },
  (table) => [
    index('fulfillment_access_grants_supplier_id_idx').on(table.supplierId),
    index('fulfillment_access_grants_status_idx').on(table.status),
    index('fulfillment_access_grants_expires_at_idx').on(table.expiresAt),
    check(
      'fulfillment_access_grants_expiry_after_grant',
      sql`${table.expiresAt} > ${table.grantedAt}`,
    ),
  ],
);
