import { sql } from 'drizzle-orm';
import {
  boolean,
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
import { catalogProposalStatusEnum } from './enums.js';

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 140 }).notNull(),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('categories_name_unique_idx').on(table.name),
    uniqueIndex('categories_slug_unique_idx').on(table.slug),
  ],
);

export const materials = pgTable(
  'materials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description'),
    unit: varchar('unit', { length: 32 }).notNull(),
    brand: varchar('brand', { length: 120 }),
    grade: varchar('grade', { length: 120 }),
    imagePath: text('image_path'),
    isArchived: boolean('is_archived').notNull().default(false),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('materials_category_id_idx').on(table.categoryId),
    index('materials_archived_idx').on(table.isArchived),
    index('materials_name_idx').on(table.name),
  ],
);

export const materialProposals = pgTable(
  'material_proposals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'restrict' }),
    proposedName: varchar('proposed_name', { length: 200 }).notNull(),
    description: text('description'),
    unit: varchar('unit', { length: 32 }).notNull(),
    brand: varchar('brand', { length: 120 }),
    grade: varchar('grade', { length: 120 }),
    status: catalogProposalStatusEnum('status').notNull().default('pending'),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    rejectionReason: text('rejection_reason'),
    createdMaterialId: uuid('created_material_id').references(() => materials.id, {
      onDelete: 'restrict',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('material_proposals_supplier_id_idx').on(table.supplierId),
    index('material_proposals_status_idx').on(table.status),
    index('material_proposals_created_material_id_idx').on(table.createdMaterialId),
  ],
);

export const supplierOffers = pgTable(
  'supplier_offers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    materialId: uuid('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'restrict' }),
    unitPrice: numeric('unit_price', { precision: 14, scale: 2 }).notNull(),
    stockQuantity: numeric('stock_quantity', { precision: 14, scale: 3 }).notNull().default('0'),
    preparationMinutes: integer('preparation_minutes').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    deactivatedAt: timestamp('deactivated_at', { withTimezone: true }),
    deactivationReason: text('deactivation_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('supplier_offers_one_active_per_material_idx')
      .on(table.supplierId, table.materialId)
      .where(sql`${table.isActive} = true`),
    index('supplier_offers_material_id_idx').on(table.materialId),
    index('supplier_offers_supplier_id_idx').on(table.supplierId),
    index('supplier_offers_active_idx').on(table.isActive),
    check('supplier_offers_unit_price_positive', sql`${table.unitPrice} > 0`),
    check('supplier_offers_stock_non_negative', sql`${table.stockQuantity} >= 0`),
    check(
      'supplier_offers_preparation_minutes_non_negative',
      sql`${table.preparationMinutes} >= 0`,
    ),
  ],
);
