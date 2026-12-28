import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseSystemSettings } from '../../src/services/settings-service.js';
import {
  buildEmailLink,
  createSimulatedEmail,
  generateEmailToken,
  hashToken,
} from '../../src/services/simulated-email-service.js';
import {
  ensureStorageDirectories,
  getStoragePaths,
  validateUpload,
} from '../../src/services/storage-service.js';
import {
  deriveAdvisoryLockKey,
  runWithAdvisoryLock,
} from '../../src/services/scheduler-service.js';

describe('Phase 3 backend services', () => {
  const tempDirectories: string[] = [];

  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('generates hashed email tokens and simulated links', () => {
    const { token, tokenHash } = generateEmailToken();

    expect(token.length).toBeGreaterThan(20);
    expect(tokenHash).toBe(hashToken(token));
    expect(buildEmailLink('verification', token, 'http://localhost:5173/')).toBe(
      `http://localhost:5173/verify-email?token=${encodeURIComponent(token)}`,
    );

    const email = createSimulatedEmail(
      'password_reset',
      'buyer@example.com',
      token,
      'http://localhost:5173',
    );
    expect(email.kind).toBe('password_reset');
    expect(email.link).toContain('/reset-password?token=');
  });

  it('parses settings with defaults and database overrides', () => {
    const settings = parseSystemSettings([
      { key: 'delivery.buffer_minutes', value: 45 },
      { key: 'delivery.fallback_speed_kmh', value: 30 },
    ]);

    expect(settings).toEqual({
      deliveryBufferMinutes: 45,
      deliveryFallbackSpeedKmh: 30,
      deliveryTodayCutoff: '18:00',
      notificationRetentionDays: 90,
    });
  });

  it('creates storage directories and enforces upload rules', () => {
    const base = mkdtempSync(join(tmpdir(), 'marketplace-storage-'));
    tempDirectories.push(base);
    const paths = getStoragePaths(base);

    ensureStorageDirectories(paths);
    expect(existsSync(paths.privateLicensesDir)).toBe(true);
    expect(existsSync(paths.publicCatalogDir)).toBe(true);

    expect(validateUpload('business_license', 'application/pdf', 5 * 1024 * 1024).valid).toBe(true);
    expect(validateUpload('business_license', 'application/pdf', 5 * 1024 * 1024 + 1).valid).toBe(
      false,
    );
    expect(validateUpload('catalog_image', 'image/webp', 1024).valid).toBe(true);
    expect(validateUpload('catalog_image', 'application/pdf', 1024).valid).toBe(false);
  });

  it('runs a task only when the advisory lock is acquired', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ locked: true }] })
      .mockResolvedValueOnce({ rows: [] });
    const pool = { query } as unknown as Pick<Pool, 'query'>;
    const task = vi.fn().mockResolvedValue(undefined);

    await expect(runWithAdvisoryLock(pool, deriveAdvisoryLockKey('test-job'), task)).resolves.toBe(
      true,
    );
    expect(task).toHaveBeenCalledOnce();
    expect(query).toHaveBeenNthCalledWith(
      1,
      'SELECT pg_try_advisory_lock($1) AS locked',
      [deriveAdvisoryLockKey('test-job')],
    );
    expect(query).toHaveBeenNthCalledWith(2, 'SELECT pg_advisory_unlock($1)', [
      deriveAdvisoryLockKey('test-job'),
    ]);

    const busyPool = {
      query: vi.fn().mockResolvedValueOnce({ rows: [{ locked: false }] }),
    } as unknown as Pick<Pool, 'query'>;
    const skippedTask = vi.fn().mockResolvedValue(undefined);

    await expect(runWithAdvisoryLock(busyPool, 1, skippedTask)).resolves.toBe(false);
    expect(skippedTask).not.toHaveBeenCalled();
  });
});
