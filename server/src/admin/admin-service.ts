import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { FULFILLMENT_GRANT_DURATION_MS } from '../config/fulfillment.js';
import type { Database } from '../db/client.js';
import {
  adminAuditLogs,
  fulfillmentAccessGrants,
  refreshTokens,
  supplierDocuments,
  supplierProfiles,
  users,
} from '../db/schema/index.js';
import {
  getLatestSupplierDocument,
  getSupplierProfile,
  type SupplierProfileResponse,
} from '../profiles/profile-service.js';
import { recordAdminAudit } from '../services/audit-service.js';
import { AppError } from '../utils/app-error.js';

type SupplierProfileRow = typeof supplierProfiles.$inferSelect;
type SupplierDocumentRow = typeof supplierDocuments.$inferSelect;

export interface AdminSupplierListItem extends SupplierProfileResponse {
  email: string;
  accountStatus: 'pending_verification' | 'active' | 'suspended' | 'deactivated';
}

export interface AdminUserListItem {
  id: string;
  email: string;
  role: 'buyer' | 'supplier' | 'admin';
  accountStatus: 'pending_verification' | 'active' | 'suspended' | 'deactivated';
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

export interface FulfillmentGrantView {
  id: string;
  supplierId: string;
  grantedByUserId: string;
  status: 'active' | 'revoked' | 'expired';
  reason: string;
  grantedAt: Date;
  expiresAt: Date;
}

async function getSupplierUser(db: Database, supplierId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, supplierId)).limit(1);
  if (!user || user.role !== 'supplier') {
    throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');
  }
  return user;
}

export async function listSuppliers(
  db: Database,
  status?: 'pending' | 'approved' | 'rejected',
): Promise<AdminSupplierListItem[]> {
  const rows: SupplierProfileRow[] = status
    ? await db
        .select()
        .from(supplierProfiles)
        .where(eq(supplierProfiles.approvalStatus, status))
        .orderBy(desc(supplierProfiles.submittedAt))
    : await db.select().from(supplierProfiles).orderBy(desc(supplierProfiles.submittedAt));

  const results: AdminSupplierListItem[] = [];
  for (const row of rows) {
    const user = await getSupplierUser(db, row.userId);
    const profile = await getSupplierProfile(db, row.userId);
    results.push({
      ...profile,
      email: user.email,
      accountStatus: user.accountStatus,
    });
  }
  return results;
}

export async function approveSupplier(
  db: Database,
  adminId: string,
  supplierId: string,
): Promise<SupplierProfileResponse> {
  const profile = await db
    .select()
    .from(supplierProfiles)
    .where(eq(supplierProfiles.userId, supplierId))
    .limit(1);
  if (!profile[0]) {
    throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');
  }

  const document = await getLatestSupplierDocument(db, supplierId);
  if (!document) {
    throw new AppError(
      409,
      'LICENSE_REQUIRED',
      'A business license must be uploaded before approval.',
    );
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(supplierProfiles)
      .set({
        approvalStatus: 'approved',
        rejectionReason: null,
        approvedAt: now,
        rejectedAt: null,
        updatedAt: now,
      })
      .where(eq(supplierProfiles.userId, supplierId));

    await tx
      .update(supplierDocuments)
      .set({
        validationStatus: 'valid',
        reviewedByUserId: adminId,
        reviewedAt: now,
        rejectionReason: null,
      })
      .where(eq(supplierDocuments.id, document.id));
  });

  await recordAdminAudit(db, {
    adminId,
    action: 'supplier.approved',
    entityType: 'supplier',
    entityId: supplierId,
    reason: 'Business license reviewed and approved.',
  });

  return getSupplierProfile(db, supplierId);
}

export async function rejectSupplier(
  db: Database,
  adminId: string,
  supplierId: string,
  reason: string,
): Promise<SupplierProfileResponse> {
  const profile = await db
    .select()
    .from(supplierProfiles)
    .where(eq(supplierProfiles.userId, supplierId))
    .limit(1);
  if (!profile[0]) {
    throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');
  }

  const document = await getLatestSupplierDocument(db, supplierId);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(supplierProfiles)
      .set({
        approvalStatus: 'rejected',
        rejectionReason: reason.trim(),
        rejectedAt: now,
        approvedAt: null,
        updatedAt: now,
      })
      .where(eq(supplierProfiles.userId, supplierId));

    if (document) {
      await tx
        .update(supplierDocuments)
        .set({
          validationStatus: 'invalid',
          reviewedByUserId: adminId,
          reviewedAt: now,
          rejectionReason: reason.trim(),
        })
        .where(eq(supplierDocuments.id, document.id));
    }
  });

  await recordAdminAudit(db, {
    adminId,
    action: 'supplier.rejected',
    entityType: 'supplier',
    entityId: supplierId,
    reason: reason.trim(),
  });

  return getSupplierProfile(db, supplierId);
}

export async function listUsers(
  db: Database,
  filters: { role?: 'buyer' | 'supplier' | 'admin'; status?: 'pending_verification' | 'active' | 'suspended' | 'deactivated' },
): Promise<AdminUserListItem[]> {
  const conditions = [
    filters.role ? eq(users.role, filters.role) : undefined,
    filters.status ? eq(users.accountStatus, filters.status) : undefined,
  ].filter(Boolean);

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      accountStatus: users.accountStatus,
      emailVerifiedAt: users.emailVerifiedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(users.createdAt));

  return rows;
}

async function updateUserStatus(
  db: Database,
  adminId: string,
  userId: string,
  accountStatus: 'active' | 'suspended' | 'deactivated',
  action: string,
  reason: string,
): Promise<AdminUserListItem> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  if (user.role === 'admin') {
    throw new AppError(403, 'FORBIDDEN', 'Administrator accounts cannot be suspended or deactivated.');
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ accountStatus, updatedAt: now })
      .where(eq(users.id, userId));

    if (accountStatus !== 'active') {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
    }
  });

  await recordAdminAudit(db, {
    adminId,
    action,
    entityType: 'user',
    entityId: userId,
    reason,
  });

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    accountStatus,
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
  };
}

export function suspendUser(
  db: Database,
  adminId: string,
  userId: string,
  reason: string,
): Promise<AdminUserListItem> {
  return updateUserStatus(db, adminId, userId, 'suspended', 'user.suspended', reason);
}

export function reactivateUser(
  db: Database,
  adminId: string,
  userId: string,
  reason: string,
): Promise<AdminUserListItem> {
  return updateUserStatus(db, adminId, userId, 'active', 'user.reactivated', reason);
}

export function deactivateUser(
  db: Database,
  adminId: string,
  userId: string,
  reason: string,
): Promise<AdminUserListItem> {
  return updateUserStatus(db, adminId, userId, 'deactivated', 'user.deactivated', reason);
}

export async function grantFulfillmentAccess(
  db: Database,
  adminId: string,
  supplierId: string,
  reason: string,
): Promise<FulfillmentGrantView> {
  await getSupplierUser(db, supplierId);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + FULFILLMENT_GRANT_DURATION_MS);

  const [grant] = await db.transaction(async (tx) => {
    await tx
      .update(fulfillmentAccessGrants)
      .set({ status: 'expired' })
      .where(
        and(
          eq(fulfillmentAccessGrants.supplierId, supplierId),
          eq(fulfillmentAccessGrants.status, 'active'),
        ),
      );

    return tx
      .insert(fulfillmentAccessGrants)
      .values({
        supplierId,
        grantedByUserId: adminId,
        status: 'active',
        reason: reason.trim(),
        grantedAt: now,
        expiresAt,
      })
      .returning();
  });

  if (!grant) {
    throw new AppError(500, 'GRANT_FAILED', 'Unable to create fulfillment access.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'supplier.fulfillment_access_granted',
    entityType: 'supplier',
    entityId: supplierId,
    reason: reason.trim(),
  });

  return grant;
}

export async function revokeFulfillmentAccess(
  db: Database,
  adminId: string,
  supplierId: string,
  reason: string,
): Promise<void> {
  await getSupplierUser(db, supplierId);
  const now = new Date();

  await db
    .update(fulfillmentAccessGrants)
    .set({
      status: 'revoked',
      revokedAt: now,
      revokedByUserId: adminId,
    })
    .where(
      and(
        eq(fulfillmentAccessGrants.supplierId, supplierId),
        eq(fulfillmentAccessGrants.status, 'active'),
      ),
    );

  await recordAdminAudit(db, {
    adminId,
    action: 'supplier.fulfillment_access_revoked',
    entityType: 'supplier',
    entityId: supplierId,
    reason: reason.trim(),
  });
}

export async function listAuditLogs(
  db: Database,
  options: { page: number; limit: number },
): Promise<{ logs: (typeof adminAuditLogs.$inferSelect)[]; total: number }> {
  const offset = (options.page - 1) * options.limit;
  const [logs, totalResult] = await Promise.all([
    db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(options.limit)
      .offset(offset),
    db.select({ count: count() }).from(adminAuditLogs),
  ]);

  return { logs, total: totalResult[0]?.count ?? 0 };
}

export async function getSupplierLicenseForAdmin(
  db: Database,
  adminId: string,
  supplierId: string,
): Promise<SupplierDocumentRow> {
  const document = await getLatestSupplierDocument(db, supplierId);
  if (!document) {
    throw new AppError(404, 'LICENSE_NOT_FOUND', 'No business license has been uploaded.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'supplier.license_viewed',
    entityType: 'supplier',
    entityId: supplierId,
    reason: 'Administrator viewed the business license document.',
  });

  return document;
}
