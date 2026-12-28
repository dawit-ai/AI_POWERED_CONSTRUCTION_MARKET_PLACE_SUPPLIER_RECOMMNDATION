import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { supplierOffers, materials } from './catalog.js';
import {
  actorTypeEnum,
  deliveryRequirementEnum,
  orderStatusEnum,
  stockMovementTypeEnum,
  stockRestorationStatusEnum,
} from './enums.js';

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: varchar('order_number', { length: 32 }).notNull(),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: orderStatusEnum('status').notNull().default('pending'),

    deliveryRequirement: deliveryRequirementEnum('delivery_requirement').notNull().default('asap'),
    requestedDeliveryDate: date('requested_delivery_date', { mode: 'string' }),
    deliveryWindowStartAt: timestamp('delivery_window_start_at', { withTimezone: true }),
    deliveryWindowEndAt: timestamp('delivery_window_end_at', { withTimezone: true }),

    deliveryRecipientName: varchar('delivery_recipient_name', { length: 160 }).notNull(),
    deliveryPhone: varchar('delivery_phone', { length: 32 }).notNull(),
    deliveryAddressDescription: text('delivery_address_description').notNull(),
    deliveryLatitude: numeric('delivery_latitude', { precision: 10, scale: 7 }).notNull(),
    deliveryLongitude: numeric('delivery_longitude', { precision: 10, scale: 7 }).notNull(),

    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
    deliveryFee: numeric('delivery_fee', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull(),

    responseDeadline: timestamp('response_deadline', { withTimezone: true }).notNull(),
    paymentDeadline: timestamp('payment_deadline', { withTimezone: true }),

    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    processingAt: timestamp('processing_at', { withTimezone: true }),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    expiredAt: timestamp('expired_at', { withTimezone: true }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),

    rejectionReason: text('rejection_reason'),
    cancellationReason: text('cancellation_reason'),
    cancellationActor: actorTypeEnum('cancellation_actor'),
    cancelledByUserId: uuid('cancelled_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),

    isLate: boolean('is_late').notNull().default(false),
    lateFlaggedAt: timestamp('late_flagged_at', { withTimezone: true }),

    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('orders_order_number_unique_idx').on(table.orderNumber),
    index('orders_buyer_id_idx').on(table.buyerId),
    index('orders_supplier_id_idx').on(table.supplierId),
    index('orders_status_idx').on(table.status),
    index('orders_response_deadline_idx').on(table.responseDeadline),
    index('orders_payment_deadline_idx').on(table.paymentDeadline),
    check('orders_subtotal_non_negative', sql`${table.subtotal} >= 0`),
    check('orders_delivery_fee_non_negative', sql`${table.deliveryFee} >= 0`),
    check('orders_total_non_negative', sql`${table.total} >= 0`),
    check(
      'orders_latitude_range',
      sql`${table.deliveryLatitude} >= -90 AND ${table.deliveryLatitude} <= 90`,
    ),
    check(
      'orders_longitude_range',
      sql`${table.deliveryLongitude} >= -180 AND ${table.deliveryLongitude} <= 180`,
    ),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => supplierOffers.id, { onDelete: 'restrict' }),
    materialId: uuid('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'restrict' }),
    materialName: varchar('material_name', { length: 200 }).notNull(),
    materialUnit: varchar('material_unit', { length: 32 }).notNull(),
    materialBrand: varchar('material_brand', { length: 120 }),
    materialGrade: varchar('material_grade', { length: 120 }),
    quantity: numeric('quantity', { precision: 14, scale: 3 }).notNull(),
    unitPrice: numeric('unit_price', { precision: 14, scale: 2 }).notNull(),
    lineTotal: numeric('line_total', { precision: 14, scale: 2 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('order_items_order_offer_unique_idx').on(table.orderId, table.offerId),
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_offer_id_idx').on(table.offerId),
    check('order_items_quantity_positive', sql`${table.quantity} > 0`),
    check('order_items_unit_price_non_negative', sql`${table.unitPrice} >= 0`),
    check('order_items_line_total_non_negative', sql`${table.lineTotal} >= 0`),
  ],
);

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    fromStatus: orderStatusEnum('from_status'),
    toStatus: orderStatusEnum('to_status').notNull(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'restrict' }),
    reason: text('reason'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('order_status_history_order_id_idx').on(table.orderId),
    index('order_status_history_created_at_idx').on(table.createdAt),
  ],
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => supplierOffers.id, { onDelete: 'restrict' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'restrict' }),
    orderItemId: uuid('order_item_id').references(() => orderItems.id, { onDelete: 'restrict' }),
    movementType: stockMovementTypeEnum('movement_type').notNull(),
    quantityDelta: numeric('quantity_delta', { precision: 14, scale: 3 }).notNull(),
    reason: text('reason').notNull(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('stock_movements_offer_id_idx').on(table.offerId),
    index('stock_movements_order_id_idx').on(table.orderId),
    index('stock_movements_created_at_idx').on(table.createdAt),
    check('stock_movements_quantity_delta_non_zero', sql`${table.quantityDelta} <> 0`),
  ],
);

export const stockRestorationRecords = pgTable(
  'stock_restoration_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'restrict' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => supplierOffers.id, { onDelete: 'restrict' }),
    quantityRequested: numeric('quantity_requested', { precision: 14, scale: 3 }).notNull(),
    restoredQuantity: numeric('restored_quantity', { precision: 14, scale: 3 })
      .notNull()
      .default('0'),
    nonRestoredQuantity: numeric('non_restored_quantity', { precision: 14, scale: 3 })
      .notNull()
      .default('0'),
    goodsDispatched: boolean('goods_dispatched').notNull().default(false),
    condition: text('condition'),
    reason: text('reason'),
    status: stockRestorationStatusEnum('status').notNull().default('pending'),
    confirmedByUserId: uuid('confirmed_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    correctedByUserId: uuid('corrected_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    correctedAt: timestamp('corrected_at', { withTimezone: true }),
    adminNotes: text('admin_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('stock_restoration_records_order_item_unique_idx').on(table.orderItemId),
    index('stock_restoration_records_order_id_idx').on(table.orderId),
    index('stock_restoration_records_offer_id_idx').on(table.offerId),
    index('stock_restoration_records_status_idx').on(table.status),
    check(
      'stock_restoration_records_requested_positive',
      sql`${table.quantityRequested} > 0`,
    ),
    check(
      'stock_restoration_records_restored_non_negative',
      sql`${table.restoredQuantity} >= 0`,
    ),
    check(
      'stock_restoration_records_non_restored_non_negative',
      sql`${table.nonRestoredQuantity} >= 0`,
    ),
    check(
      'stock_restoration_records_total_not_exceed_requested',
      sql`${table.restoredQuantity} + ${table.nonRestoredQuantity} <= ${table.quantityRequested}`,
    ),
  ],
);
