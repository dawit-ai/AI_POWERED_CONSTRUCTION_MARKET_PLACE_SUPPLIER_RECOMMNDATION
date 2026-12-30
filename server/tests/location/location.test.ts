import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { AuthService } from '../../src/auth/auth-service.js';
import { JwtService } from '../../src/auth/jwt-service.js';
import type { Database } from '../../src/db/client.js';
import { getStoragePaths } from '../../src/services/storage-service.js';
import { createAddressSnapshot } from '../../src/utils/address-snapshot.js';
import { haversineDistanceKm } from '../../src/utils/haversine.js';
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
  return login.body.data.accessToken as string;
}

describe('Phase 7 address book and location', () => {
  let client: PGlite;
  let app: ReturnType<typeof createApp>;
  let storageRoot: string;
  let buyerToken: string;
  let otherBuyerToken: string;

  beforeAll(async () => {
    storageRoot = mkdtempSync(join(tmpdir(), 'marketplace-phase7-'));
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

    buyerToken = await registerVerifyLogin(app, '/api/v1/auth/register/buyer', {
      email: 'buyer-phase7@example.com',
      password: 'Password123',
      fullName: 'Buyer Seven',
      phone: '0911000000',
    });
    otherBuyerToken = await registerVerifyLogin(app, '/api/v1/auth/register/buyer', {
      email: 'buyer-phase7-other@example.com',
      password: 'Password123',
      fullName: 'Other Buyer',
      phone: '0911000001',
    });
  });

  afterAll(async () => {
    await client.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('calculates Haversine distance and creates address snapshots', () => {
    const distance = haversineDistanceKm(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 1 },
    );
    expect(distance).toBeGreaterThan(111);
    expect(distance).toBeLessThan(112);

    expect(
      createAddressSnapshot({
        recipientName: 'Buyer',
        phone: '0911',
        addressDescription: 'Site',
        latitude: '9.03',
        longitude: '38.74',
      }),
    ).toEqual({
      recipientName: 'Buyer',
      phone: '0911',
      addressDescription: 'Site',
      latitude: 9.03,
      longitude: 38.74,
    });
  });

  it('manages buyer addresses, defaults, ownership, and deletion', async () => {
    const first = await request(app)
      .post('/api/v1/buyers/me/addresses')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        label: 'Main site',
        recipientName: 'Buyer Seven',
        phone: '0911000000',
        addressDescription: 'Bole construction site',
        latitude: 8.995,
        longitude: 38.787,
      });
    expect(first.status).toBe(201);
    expect(first.body.data.address.isDefault).toBe(true);
    const firstId = first.body.data.address.id;

    const second = await request(app)
      .post('/api/v1/buyers/me/addresses')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        label: 'Store',
        recipientName: 'Buyer Seven',
        phone: '0911000000',
        addressDescription: 'Warehouse address',
        latitude: 9.01,
        longitude: 38.75,
      });
    expect(second.status).toBe(201);
    expect(second.body.data.address.isDefault).toBe(false);
    const secondId = second.body.data.address.id;

    const setDefault = await request(app)
      .post(`/api/v1/buyers/me/addresses/${secondId}/default`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(setDefault.status).toBe(200);
    expect(setDefault.body.data.address.isDefault).toBe(true);

    const list = await request(app)
      .get('/api/v1/buyers/me/addresses')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.addresses.filter((address: { isDefault: boolean }) => address.isDefault)).toHaveLength(1);

    const forbidden = await request(app)
      .patch(`/api/v1/buyers/me/addresses/${secondId}`)
      .set('Authorization', `Bearer ${otherBuyerToken}`)
      .send({
        label: 'Hijack',
        recipientName: 'Other',
        phone: '0911000001',
        addressDescription: 'Other address',
        latitude: 9,
        longitude: 38,
      });
    expect(forbidden.status).toBe(404);

    const remove = await request(app)
      .delete(`/api/v1/buyers/me/addresses/${secondId}`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(remove.status).toBe(200);

    const afterDelete = await request(app)
      .get('/api/v1/buyers/me/addresses')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(afterDelete.body.data.addresses).toHaveLength(1);
    expect(afterDelete.body.data.addresses[0].id).toBe(firstId);
    expect(afterDelete.body.data.addresses[0].isDefault).toBe(true);
  });

  it('updates supplier base coordinates and delivery radius', async () => {
    const supplierToken = await registerVerifyLogin(app, '/api/v1/auth/register/supplier', {
      email: 'supplier-phase7@example.com',
      password: 'Password123',
      ownerName: 'Supplier Seven',
      businessName: 'Seven Supplies',
      phone: '0912000000',
      addressDescription: 'Addis Ababa supply yard',
      latitude: 9.03,
      longitude: 38.74,
      tin: 'TIN-700',
      licenseNumber: 'LIC-700',
    });

    const update = await request(app)
      .patch('/api/v1/suppliers/me/location')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ latitude: 9.02, longitude: 38.76, maxDeliveryRadiusKm: 30 });
    expect(update.status).toBe(200);
    expect(update.body.data.profile).toMatchObject({
      latitude: 9.02,
      longitude: 38.76,
      maxDeliveryRadiusKm: 30,
    });

    const profile = await request(app)
      .get('/api/v1/suppliers/me')
      .set('Authorization', `Bearer ${supplierToken}`);
    expect(profile.status).toBe(200);
    expect(profile.body.data.profile.latitude).toBe(9.02);
  });
});
