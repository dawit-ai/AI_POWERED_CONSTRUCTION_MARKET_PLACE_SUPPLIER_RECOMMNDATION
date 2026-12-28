import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../../src/db/client.js';
import { adminAuditLogs } from '../../src/db/schema/index.js';
import { recordAdminAudit } from '../../src/services/audit-service.js';

describe('Phase 3 audit service', () => {
  it('inserts an administrative audit record', async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    const insert = vi.fn().mockReturnValue({ values });
    const db = { insert } as unknown as Database;

    await recordAdminAudit(db, {
      adminId: 'admin-1',
      action: 'supplier.approved',
      entityType: 'supplier',
      entityId: 'supplier-1',
      reason: 'License verified',
      metadata: { previousStatus: 'pending' },
    });

    expect(insert).toHaveBeenCalledWith(adminAuditLogs);
    expect(values).toHaveBeenCalledWith({
      adminId: 'admin-1',
      action: 'supplier.approved',
      entityType: 'supplier',
      entityId: 'supplier-1',
      reason: 'License verified',
      metadata: { previousStatus: 'pending' },
    });
  });
});
