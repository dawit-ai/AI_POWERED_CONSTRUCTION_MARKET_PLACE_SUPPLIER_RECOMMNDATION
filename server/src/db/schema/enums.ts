import { pgEnum } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['buyer', 'supplier', 'admin']);

export const accountStatusEnum = pgEnum('account_status', [
  'pending_verification',
  'active',
  'suspended',
  'deactivated',
]);

export const supplierApprovalStatusEnum = pgEnum('supplier_approval_status', [
  'pending',
  'approved',
  'rejected',
]);

export const documentValidationStatusEnum = pgEnum('document_validation_status', [
  'pending',
  'valid',
  'invalid',
]);

export const fulfillmentGrantStatusEnum = pgEnum('fulfillment_grant_status', [
  'active',
  'revoked',
  'expired',
]);

export const catalogProposalStatusEnum = pgEnum('catalog_proposal_status', [
  'pending',
  'approved',
  'rejected',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'accepted',
  'processing',
  'shipped',
  'delivered',
  'rejected',
  'cancelled',
  'expired',
]);

export const deliveryRequirementEnum = pgEnum('delivery_requirement', [
  'asap',
  'today',
  'scheduled',
]);

export const actorTypeEnum = pgEnum('actor_type', ['buyer', 'supplier', 'admin', 'system']);

export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'paid',
  'failed',
  'refunded',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'telebirr',
  'cbe_birr',
  'bank_transfer',
]);

export const paymentAttemptStatusEnum = pgEnum('payment_attempt_status', [
  'pending',
  'succeeded',
  'failed',
]);

export const refundStatusEnum = pgEnum('refund_status', ['completed']);

export const stockMovementTypeEnum = pgEnum('stock_movement_type', [
  'deduction',
  'restoration',
  'admin_correction',
]);

export const stockRestorationStatusEnum = pgEnum('stock_restoration_status', [
  'pending',
  'confirmed',
  'corrected',
]);

export const deliveryEstimateSourceEnum = pgEnum('delivery_estimate_source', [
  'openrouteservice',
  'fallback',
]);

export const deliveryStatusEnum = pgEnum('delivery_status', [
  'pending',
  'in_transit',
  'delivered',
  'failed',
]);

export const deliveryConfirmationStatusEnum = pgEnum('delivery_confirmation_status', [
  'pending',
  'confirmed',
  'disputed',
  'no_response',
]);

export const disputeStatusEnum = pgEnum('dispute_status', ['open', 'rejected', 'upheld']);

export const disputeResolutionEnum = pgEnum('dispute_resolution', [
  'rejected',
  'upheld_order_kept',
  'upheld_order_cancelled',
]);
