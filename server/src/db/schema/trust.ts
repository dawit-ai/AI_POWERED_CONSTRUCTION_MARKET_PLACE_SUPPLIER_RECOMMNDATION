import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { orders } from './orders.js';
import { disputeResolutionEnum, disputeStatusEnum } from './enums.js';

export const disputes = pgTable(
  'disputes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    reason: text('reason').notNull(),
    status: disputeStatusEnum('status').notNull().default('open'),
    resolution: disputeResolutionEnum('resolution'),
    resolutionNotes: text('resolution_notes'),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    openedAt: timestamp('opened_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('disputes_order_id_unique_idx').on(table.orderId),
    index('disputes_buyer_id_idx').on(table.buyerId),
    index('disputes_status_idx').on(table.status),
    index('disputes_reviewed_by_idx').on(table.reviewedByUserId),
  ],
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    isHidden: boolean('is_hidden').notNull().default(false),
    hiddenAt: timestamp('hidden_at', { withTimezone: true }),
    hiddenByUserId: uuid('hidden_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    permanentlyExcluded: boolean('permanently_excluded').notNull().default(false),
    permanentlyExcludedAt: timestamp('permanently_excluded_at', { withTimezone: true }),
    exclusionReason: text('exclusion_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('reviews_order_id_unique_idx').on(table.orderId),
    index('reviews_supplier_id_idx').on(table.supplierId),
    index('reviews_buyer_id_idx').on(table.buyerId),
    index('reviews_hidden_idx').on(table.isHidden),
    index('reviews_permanently_excluded_idx').on(table.permanentlyExcluded),
    check('reviews_rating_range', sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
  ],
);
