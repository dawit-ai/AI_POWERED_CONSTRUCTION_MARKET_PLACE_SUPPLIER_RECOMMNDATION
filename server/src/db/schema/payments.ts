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
import { orders } from './orders.js';
import {
  paymentAttemptStatusEnum,
  paymentMethodEnum,
  paymentStatusEnum,
  refundStatusEnum,
} from './enums.js';

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    status: paymentStatusEnum('status').notNull().default('pending'),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    method: paymentMethodEnum('method'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    refundedAt: timestamp('refunded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('payments_order_id_unique_idx').on(table.orderId),
    index('payments_status_idx').on(table.status),
    check('payments_amount_non_negative', sql`${table.amount} >= 0`),
  ],
);

export const paymentAttempts = pgTable(
  'payment_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentId: uuid('payment_id')
      .notNull()
      .references(() => payments.id, { onDelete: 'restrict' }),
    attemptNumber: integer('attempt_number').notNull(),
    method: paymentMethodEnum('method').notNull(),
    status: paymentAttemptStatusEnum('status').notNull().default('pending'),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    transactionReference: varchar('transaction_reference', { length: 80 }),
    failureReason: text('failure_reason'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('payment_attempts_payment_attempt_unique_idx').on(
      table.paymentId,
      table.attemptNumber,
    ),
    uniqueIndex('payment_attempts_transaction_reference_unique_idx')
      .on(table.transactionReference)
      .where(sql`${table.transactionReference} IS NOT NULL`),
    index('payment_attempts_payment_id_idx').on(table.paymentId),
    check(
      'payment_attempts_attempt_number_positive',
      sql`${table.attemptNumber} > 0`,
    ),
    check('payment_attempts_amount_non_negative', sql`${table.amount} >= 0`),
  ],
);

export const refunds = pgTable(
  'refunds',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    paymentId: uuid('payment_id')
      .notNull()
      .references(() => payments.id, { onDelete: 'restrict' }),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    status: refundStatusEnum('status').notNull().default('completed'),
    reference: varchar('reference', { length: 80 }).notNull(),
    reason: text('reason'),
    processedByUserId: uuid('processed_by_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('refunds_reference_unique_idx').on(table.reference),
    index('refunds_order_id_idx').on(table.orderId),
    index('refunds_payment_id_idx').on(table.paymentId),
    check('refunds_amount_non_negative', sql`${table.amount} >= 0`),
  ],
);
