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
  if (!token) throw new Error('Missing token in simulated email link.');
  return token;
}

async function registerVerifyLogin(
  app: ReturnType<typeof createApp>,
  path: '/api/v1/auth/register/buyer' | '/api/v1/auth/register/supplier',
  payload: Record<string, unknown>,
) {
  const register = await request(app).post(path).send(payload);
  expect(register.status).toBe(201);
  await request(app)
    .post('/api/v1/auth/verify-email')
    .send({ token: tokenFromLink(register.body.data.simulatedEmail.link) });
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: payload.email, password: payload.password });
  expect(login.status).toBe(200);
  return {
    accessToken: login.body.data.accessToken as string,
    userId: login.body.data.user.id as string,
  };
}

async function approvedSupplier(
  app: ReturnType<typeof createApp>,
  adminToken: string,
  suffix: string,
) {
  const supplier = await registerVerifyLogin(app, '/api/v1/auth/register/supplier', {
    email: `supplier-${suffix}@example.com`,
    password: 'Password123',
    ownerName: `Owner ${suffix}`,
    businessName: `Business ${suffix}`,
    phone: '0912000000',
    addressDescription: 'Addis Ababa supply yard',
    latitude: 9.03,
    longitude: 38.74,
    tin: `TIN-${suffix}`,
    licenseNumber: `LIC-${suffix}`,
  });

  await request(app)
    .post('/api/v1/suppliers/me/license')
    .set('Authorization', `Bearer ${supplier.accessToken}`)
    .attach('license', Buffer.from('%PDF-1.4 license'), {
      filename: 'license.pdf',
      contentType: 'application/pdf',
    });

  const approve = await request(app)
    .post(`/api/v1/admin/suppliers/${supplier.userId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`);
  expect(approve.status).toBe(200);
  return supplier;
}

describe('Phase 6 catalog and supplier offer management', () => {
  let client: PGlite;
  let app: ReturnType<typeof createApp>;
  let storageRoot: string;
  let adminToken: string;
  let supplierToken: string;
  let supplierId: string;
  let categoryId: string;
  let materialId: string;

  beforeAll(async () => {
    storageRoot = mkdtempSync(join(tmpdir(), 'marketplace-phase6-'));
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
      email: 'admin-phase6@example.com',
      passwordHash: await hashPassword('Password123'),
      role: 'admin',
      accountStatus: 'active',
      emailVerifiedAt: new Date(),
    });
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-phase6@example.com', password: 'Password123' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    const supplier = await approvedSupplier(app, adminToken, 'six');
    supplierToken = supplier.accessToken;
    supplierId = supplier.userId;
  });

  afterAll(async () => {
    await client.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('creates categories and materials and exposes public catalog search', async () => {
    const category = await request(app)
      .post('/api/v1/admin/catalog/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Cement', description: 'Cement products' });
    expect(category.status).toBe(201);
    categoryId = category.body.data.category.id;

    const material = await request(app)
      .post('/api/v1/admin/catalog/materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryId,
        name: 'OPC 42.5 Cement',
        unit: 'bag',
        brand: 'Dangote',
        grade: '42.5',
      });
    expect(material.status).toBe(201);
    materialId = material.body.data.material.id;

    const publicList = await request(app).get('/api/v1/catalog/materials?search=Cement');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.materials).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: materialId, name: 'OPC 42.5 Cement' }),
      ]),
    );
  });

  it('allows an approved supplier to create, update, deactivate, and activate offers', async () => {
    const create = await request(app)
      .post('/api/v1/suppliers/me/offers')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ materialId, unitPrice: 650, stockQuantity: 100, preparationMinutes: 60 });
    expect(create.status).toBe(201);
    const offerId = create.body.data.offer.id;

    const duplicate = await request(app)
      .post('/api/v1/suppliers/me/offers')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ materialId, unitPrice: 640, stockQuantity: 80, preparationMinutes: 60 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ACTIVE_OFFER_EXISTS');

    const update = await request(app)
      .patch(`/api/v1/suppliers/me/offers/${offerId}`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ unitPrice: 630, stockQuantity: 90 });
    expect(update.status).toBe(200);
    expect(update.body.data.offer.unitPrice).toBe('630.00');

    const offers = await request(app).get(`/api/v1/catalog/materials/${materialId}/offers`);
    expect(offers.status).toBe(200);
    expect(offers.body.data.offers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ offerId, unitPrice: 630, businessName: 'Business six' }),
      ]),
    );

    const deactivate = await request(app)
      .post(`/api/v1/suppliers/me/offers/${offerId}/deactivate`)
      .set('Authorization', `Bearer ${supplierToken}`);
    expect(deactivate.status).toBe(200);

    const publicAfterDeactivate = await request(app).get(
      `/api/v1/catalog/materials/${materialId}/offers`,
    );
    expect(publicAfterDeactivate.body.data.offers).toHaveLength(0);

    const activate = await request(app)
      .post(`/api/v1/suppliers/me/offers/${offerId}/activate`)
      .set('Authorization', `Bearer ${supplierToken}`);
    expect(activate.status).toBe(200);
  });

  it('archives and restores materials while deactivating existing offers', async () => {
    const archive = await request(app)
      .post(`/api/v1/admin/catalog/materials/${materialId}/archive`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(archive.status).toBe(200);
    expect(archive.body.data.material.isArchived).toBe(true);

    const publicList = await request(app).get('/api/v1/catalog/materials');
    expect(publicList.body.data.materials.some((item: { id: string }) => item.id === materialId)).toBe(
      false,
    );

    const offers = await request(app)
      .get('/api/v1/suppliers/me/offers')
      .set('Authorization', `Bearer ${supplierToken}`);
    const archivedOffer = offers.body.data.offers.find(
      (item: { materialId: string }) => item.materialId === materialId,
    );
    expect(archivedOffer.isActive).toBe(false);
    expect(archivedOffer.deactivationReason).toBe('material_archived');

    const createWhileArchived = await request(app)
      .post('/api/v1/suppliers/me/offers')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ materialId, unitPrice: 600, stockQuantity: 50, preparationMinutes: 30 });
    expect(createWhileArchived.status).toBe(409);
    expect(createWhileArchived.body.error.code).toBe('MATERIAL_ARCHIVED');

    const restore = await request(app)
      .post(`/api/v1/admin/catalog/materials/${materialId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(restore.status).toBe(200);

    const reactivate = await request(app)
      .post(`/api/v1/suppliers/me/offers/${archivedOffer.id}/activate`)
      .set('Authorization', `Bearer ${supplierToken}`);
    expect(reactivate.status).toBe(200);
  });

  it('supports supplier proposals, admin approval, and rejection', async () => {
    const createProposal = await request(app)
      .post('/api/v1/suppliers/me/material-proposals')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        categoryId,
        proposedName: 'Portland Cement 32.5',
        unit: 'bag',
        brand: 'Mugher',
        grade: '32.5',
      });
    expect(createProposal.status).toBe(201);
    const proposalId = createProposal.body.data.proposal.id;

    const pending = await request(app)
      .get('/api/v1/admin/catalog/proposals?status=pending')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pending.body.data.proposals.some((item: { id: string }) => item.id === proposalId)).toBe(
      true,
    );

    const approve = await request(app)
      .post(`/api/v1/admin/catalog/proposals/${proposalId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.material.name).toBe('Portland Cement 32.5');

    const second = await request(app)
      .post('/api/v1/suppliers/me/material-proposals')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ categoryId, proposedName: 'Rejected Material', unit: 'piece' });
    const reject = await request(app)
      .post(`/api/v1/admin/catalog/proposals/${second.body.data.proposal.id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Duplicate material entry.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.proposal.status).toBe('rejected');
  });

  it('blocks unapproved suppliers and accepts catalog images', async () => {
    const pendingSupplier = await registerVerifyLogin(app, '/api/v1/auth/register/supplier', {
      email: 'pending-phase6@example.com',
      password: 'Password123',
      ownerName: 'Pending Owner',
      businessName: 'Pending Business',
      phone: '0912000001',
      addressDescription: 'Addis Ababa supply yard',
      latitude: 9.03,
      longitude: 38.74,
      tin: 'TIN-P6',
      licenseNumber: 'LIC-P6',
    });

    const blocked = await request(app)
      .post('/api/v1/suppliers/me/offers')
      .set('Authorization', `Bearer ${pendingSupplier.accessToken}`)
      .send({ materialId, unitPrice: 600, stockQuantity: 10, preparationMinutes: 30 });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('SUPPLIER_NOT_APPROVED');

    const image = await request(app)
      .post(`/api/v1/admin/catalog/materials/${materialId}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', Buffer.from('fake-image-bytes'), {
        filename: 'cement.jpg',
        contentType: 'image/jpeg',
      });
    expect(image.status).toBe(201);
    expect(image.body.data.material.imagePath).toEqual(expect.any(String));

    const publicImage = await request(app).get(`/api/v1/catalog/materials/${materialId}/image`);
    expect(publicImage.status).toBe(200);
    expect(publicImage.headers['content-type']).toContain('image/jpeg');
  });
});
