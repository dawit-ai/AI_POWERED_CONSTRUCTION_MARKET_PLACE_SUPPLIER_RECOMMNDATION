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
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { orders } from './orders.js';
import {
  deliveryConfirmationStatusEnum,
  deliveryEstimateSourceEnum,
  deliveryStatusEnum,
} from './enums.js';

export const deliveries = pgTable(
  'deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    preparationMinutes: integer('preparation_minutes').notNull(),
    distanceKm: numeric('distance_km', { precision: 10, scale: 3 }),
    travelTimeMinutes: integer('travel_time_minutes').notNull(),
    bufferMinutes: integer('buffer_minutes').notNull().default(30),
    estimatedArrivalAt: timestamp('estimated_arrival_at', { withTimezone: true }).notNull(),
    estimateSource: deliveryEstimateSourceEnum('estimate_source').notNull(),
    isFallback: boolean('is_fallback').notNull().default(false),
    deliveryStatus: deliveryStatusEnum('delivery_status').notNull().default('pending'),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('deliveries_order_id_unique_idx').on(table.orderId),
    index('deliveries_status_idx').on(table.deliveryStatus),
    check(
      'deliveries_preparation_minutes_non_negative',
      sql`${table.preparationMinutes} >= 0`,
    ),
    check(
      'deliveries_travel_time_minutes_non_negative',
      sql`${table.travelTimeMinutes} >= 0`,
    ),
    check('deliveries_buffer_minutes_non_negative', sql`${table.bufferMinutes} >= 0`),
  ],
);

export const deliveryEstimateHistory = pgTable(
  'delivery_estimate_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    previousPreparationMinutes: integer('previous_preparation_minutes').notNull(),
    newPreparationMinutes: integer('new_preparation_minutes').notNull(),
    previousEstimatedArrivalAt: timestamp('previous_estimated_arrival_at', {
      withTimezone: true,
    }).notNull(),
    newEstimatedArrivalAt: timestamp('new_estimated_arrival_at', { withTimezone: true }).notNull(),
    travelTimeMinutes: integer('travel_time_minutes').notNull(),
    bufferMinutes: integer('buffer_minutes').notNull(),
    estimateSource: deliveryEstimateSourceEnum('estimate_source').notNull(),
    isFallback: boolean('is_fallback').notNull().default(false),
    changedByUserId: uuid('changed_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('delivery_estimate_history_order_id_idx').on(table.orderId),
    index('delivery_estimate_history_created_at_idx').on(table.createdAt),
    check(
      'delivery_estimate_history_preparation_non_negative',
      sql`${table.newPreparationMinutes} >= 0`,
    ),
  ],
);

export const deliveryAttempts = pgTable(
  'delivery_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    attemptNumber: integer('attempt_number').notNull(),
    failureReason: text('failure_reason').notNull(),
    notes: text('notes'),
    rescheduledFor: timestamp('rescheduled_for', { withTimezone: true }),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('delivery_attempts_order_attempt_unique_idx').on(
      table.orderId,
      table.attemptNumber,
    ),
    index('delivery_attempts_order_id_idx').on(table.orderId),
    check('delivery_attempts_attempt_number_positive', sql`${table.attemptNumber} > 0`),
  ],
);

export const deliveryConfirmations = pgTable(
  'delivery_confirmations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    status: deliveryConfirmationStatusEnum('status').notNull().default('pending'),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('delivery_confirmations_order_id_unique_idx').on(table.orderId),
    index('delivery_confirmations_status_idx').on(table.status),
  ],
);
