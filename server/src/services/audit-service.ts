import type { Database } from '../db/client.js';
import { adminAuditLogs } from '../db/schema/index.js';

export interface RecordAdminAuditInput {
  adminId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAdminAudit(db: Database, input: RecordAdminAuditInput): Promise<void> {
  await db.insert(adminAuditLogs).values({
    adminId: input.adminId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    reason: input.reason,
    metadata: input.metadata ?? {},
  });
}
