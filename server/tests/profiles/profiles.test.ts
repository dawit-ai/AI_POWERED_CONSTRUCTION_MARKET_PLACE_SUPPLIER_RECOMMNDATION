import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { AuthService } from '../../src/auth/auth-service.js';
import { JwtService } from '../../src/auth/jwt-service.js';
import { hashPassword } from '../../src/auth/password-service.js';
import type { Database } from '../../src/db/client.js';
import { users } from '../../src/db/schema/index.js';
import { getStoragePaths } from '../../src/services/storage-service.js';
import { createTestDatabase } from '../helpers/test-db.js';

function tokenFromLink(link: string): string {
  const token = new URL(link).searchParams.get('token');
  if (!token) {
    throw new Error('Simulated email link did not contain a token.');
  }
  return token;
}

async function registerVerifyLogin(
  app: ReturnType<typeof createApp>,
  path: '/api/v1/auth/register/buyer' | '/api/v1/auth/register/supplier',
  payload: Record<string, unknown>,
): Promise<{ accessToken: string; userId: string }> {
  const register = await request(app).post(path).send(payload);
  expect(register.status).toBe(201);
  const token = tokenFromLink(register.body.data.simulatedEmail.link);
  await request(app).post('/api/v1/auth/verify-email').send({ token });
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: payload.email, password: payload.password });
  expect(login.status).toBe(200);
  return {
    accessToken: login.body.data.accessToken,
    userId: login.body.data.user.id,
  };
}

describe('Phase 5 profiles, supplier approval, and administration', () => {
  let client: PGlite;
  let app: ReturnType<typeof createApp>;
  let storageRoot: string;
  let adminToken: string;
  let buyerToken: string;
  let buyerUserId: string;

  beforeAll(async () => {
    storageRoot = mkdtempSync(join(tmpdir(), 'marketplace-phase5-'));
    const testDatabase = await createTestDatabase();
    client = testDatabase.client;
    const db: Database = testDatabase.db;
    const jwtService = new JwtService('a'.repeat(32), 'b'.repeat(32));
    const authService = new AuthService({
      db,
      jwtService,
      demoMode: true,
      clientOrigin: 'http://localhost:5173',
    });
    app = createApp(
      { apiPrefix: '/api/v1', clientOrigin: 'http://localhost:5173', logRequests: false },
      {
        db,
        jwtService,
        authService,
        secureCookies: false,
        storagePaths: getStoragePaths(storageRoot),
      },
    );

    await db.insert(users).values({
      email: 'admin-phase5@example.com',
      passwordHash: await hashPassword('Password123'),
      role: 'admin',
      accountStatus: 'active',
      emailVerifiedAt: new Date(),
    });
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-phase5@example.com', password: 'Password123' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    const buyer = await registerVerifyLogin(app, '/api/v1/auth/register/buyer', {
      email: 'buyer-phase5@example.com',
      password: 'Password123',
      fullName: 'Buyer Five',
      phone: '0911000000',
    });
    buyerToken = buyer.accessToken;
    buyerUserId = buyer.userId;
  });

  afterAll(async () => {
    await client.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('updates the buyer profile', async () => {
    const update = await request(app)
      .patch('/api/v1/buyers/me')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ fullName: 'Updated Buyer', phone: '0911999999' });

    expect(update.status).toBe(200);
    expect(update.body.data.profile).toMatchObject({
      fullName: 'Updated Buyer',
      phone: '0911999999',
    });

    const read = await request(app)
      .get('/api/v1/buyers/me')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(read.status).toBe(200);
    expect(read.body.data.profile.fullName).toBe('Updated Buyer');
  });

  it('uploads a private license and lets an administrator approve the supplier', async () => {
    const supplier = await registerVerifyLogin(app, '/api/v1/auth/register/supplier', {
      email: 'supplier-phase5@example.com',
      password: 'Password123',
      ownerName: 'Supplier Five',
      businessName: 'Five Building Supplies',
      phone: '0912000000',
      addressDescription: 'Addis Ababa supply yard',
      latitude: 9.03,
      longitude: 38.74,
      tin: 'TIN-500',
      licenseNumber: 'LIC-500',
    });

    const update = await request(app)
      .patch('/api/v1/suppliers/me')
      .set('Authorization', `Bearer ${supplier.accessToken}`)
      .send({
        ownerName: 'Supplier Five',
        businessName: 'Five Building Supplies',
        phone: '0912000000',
        addressDescription: 'Addis Ababa supply yard',
        latitude: 9.03,
        longitude: 38.74,
        tin: 'TIN-500',
        licenseNumber: 'LIC-500',
        maxDeliveryRadiusKm: 25,
        deliveryFee: 350,
        freeDeliveryThreshold: 10000,
      });
    expect(update.status).toBe(200);
    expect(update.body.data.profile).toMatchObject({
      maxDeliveryRadiusKm: 25,
      deliveryFee: 350,
      freeDeliveryThreshold: 10000,
    });

    const upload = await request(app)
      .post('/api/v1/suppliers/me/license')
      .set('Authorization', `Bearer ${supplier.accessToken}`)
      .attach('license', Buffer.from('%PDF-1.4 test license'), {
        filename: 'license.pdf',
        contentType: 'application/pdf',
      });
    expect(upload.status).toBe(201);
    expect(upload.body.data.document.validationStatus).toBe('pending');

    const pending = await request(app)
      .get('/api/v1/admin/suppliers?status=pending')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pending.status).toBe(200);
    expect(pending.body.data.suppliers.some((item: { profile: { userId: string } }) => item.profile.userId === supplier.userId)).toBe(true);

    const license = await request(app)
      .get(`/api/v1/admin/suppliers/${supplier.userId}/license`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(license.status).toBe(200);
    expect(license.headers['content-type']).toContain('application/pdf');

    const forbidden = await request(app)
      .get(`/api/v1/admin/suppliers/${supplier.userId}/license`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(forbidden.status).toBe(403);

    const approve = await request(app)
      .post(`/api/v1/admin/suppliers/${supplier.userId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.supplier.profile.approvalStatus).toBe('approved');
    expect(approve.body.data.supplier.currentLicense.validationStatus).toBe('valid');

    const ownProfile = await request(app)
      .get('/api/v1/suppliers/me')
      .set('Authorization', `Bearer ${supplier.accessToken}`);
    expect(ownProfile.body.data.profile.approvalStatus).toBe('approved');
  });

  it('blocks approval without a license and supports rejection and resubmission', async () => {
    const supplier = await registerVerifyLogin(app, '/api/v1/auth/register/supplier', {
      email: 'supplier-reject-phase5@example.com',
      password: 'Password123',
      ownerName: 'Rejected Supplier',
      businessName: 'Rejected Supplies',
      phone: '0912000001',
      addressDescription: 'Addis Ababa supply yard',
      latitude: 9.03,
      longitude: 38.74,
      tin: 'TIN-501',
      licenseNumber: 'LIC-501',
    });

    const noLicense = await request(app)
      .post(`/api/v1/admin/suppliers/${supplier.userId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(noLicense.status).toBe(409);
    expect(noLicense.body.error.code).toBe('LICENSE_REQUIRED');

    await request(app)
      .post('/api/v1/suppliers/me/license')
      .set('Authorization', `Bearer ${supplier.accessToken}`)
      .attach('license', Buffer.from('%PDF-1.4 rejected license'), {
        filename: 'license.pdf',
        contentType: 'application/pdf',
      });

    const reject = await request(app)
      .post(`/api/v1/admin/suppliers/${supplier.userId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'License image is not readable.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.supplier.profile.approvalStatus).toBe('rejected');
    expect(reject.body.data.supplier.profile.rejectionReason).toBe('License image is not readable.');

    const resubmit = await request(app)
      .post('/api/v1/suppliers/me/resubmit')
      .set('Authorization', `Bearer ${supplier.accessToken}`);
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.profile.approvalStatus).toBe('pending');
  });

  it('suspends and reactivates users, grants fulfillment access, and audits actions', async () => {
    const suspend = await request(app)
      .post(`/api/v1/admin/users/${buyerUserId}/suspend`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Policy review' });
    expect(suspend.status).toBe(200);
    expect(suspend.body.data.user.accountStatus).toBe('suspended');

    const blocked = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const reactivate = await request(app)
      .post(`/api/v1/admin/users/${suspend.body.data.user.id}/reactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Review complete' });
    expect(reactivate.status).toBe(200);
    expect(reactivate.body.data.user.accountStatus).toBe('active');

    const supplier = await registerVerifyLogin(app, '/api/v1/auth/register/supplier', {
      email: 'supplier-grant-phase5@example.com',
      password: 'Password123',
      ownerName: 'Grant Supplier',
      businessName: 'Grant Supplies',
      phone: '0912000002',
      addressDescription: 'Addis Ababa supply yard',
      latitude: 9.03,
      longitude: 38.74,
      tin: 'TIN-502',
      licenseNumber: 'LIC-502',
    });

    const grant = await request(app)
      .post(`/api/v1/admin/suppliers/${supplier.userId}/fulfillment-access`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Complete paid orders' });
    expect(grant.status).toBe(200);
    expect(grant.body.data.grant.status).toBe('active');
    const durationDays =
      (new Date(grant.body.data.grant.expiresAt).getTime() -
        new Date(grant.body.data.grant.grantedAt).getTime()) /
      (24 * 60 * 60 * 1000);
    expect(durationDays).toBeGreaterThan(6.9);
    expect(durationDays).toBeLessThan(7.1);

    const revoke = await request(app)
      .delete(`/api/v1/admin/suppliers/${supplier.userId}/fulfillment-access`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Fulfillment complete' });
    expect(revoke.status).toBe(200);

    const audit = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.data.logs.length).toBeGreaterThan(0);
    expect(
      audit.body.data.logs.some((log: { action: string }) => log.action === 'supplier.approved'),
    ).toBe(true);
    expect(
      audit.body.data.logs.some((log: { action: string }) => log.action === 'user.suspended'),
    ).toBe(true);
  });
});
