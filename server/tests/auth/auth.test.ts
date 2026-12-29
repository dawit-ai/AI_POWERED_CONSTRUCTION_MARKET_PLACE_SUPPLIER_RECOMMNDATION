import type { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { AuthService } from '../../src/auth/auth-service.js';
import { JwtService } from '../../src/auth/jwt-service.js';
import type { Database } from '../../src/db/client.js';
import { createTestDatabase } from '../helpers/test-db.js';

const buyer = {
  email: 'buyer-phase4@example.com',
  password: 'Password123',
  fullName: 'Phase Four Buyer',
  phone: '0911000000',
};

const supplier = {
  email: 'supplier-phase4@example.com',
  password: 'Password123',
  ownerName: 'Supplier Owner',
  businessName: 'Supplier Business',
  phone: '0912000000',
  addressDescription: 'Addis Ababa construction supply area',
  latitude: 9.03,
  longitude: 38.74,
  tin: 'TIN-001',
  licenseNumber: 'LIC-001',
};

function tokenFromLink(link: string): string {
  const token = new URL(link).searchParams.get('token');
  if (!token) {
    throw new Error('Simulated email link did not contain a token.');
  }
  return token;
}

describe('Phase 4 authentication flow', () => {
  let client: PGlite;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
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
      { db, jwtService, authService, secureCookies: false },
    );
  });

  afterAll(async () => {
    await client.close();
  });

  it('registers, verifies, logs in, refreshes, and logs out a buyer', async () => {
    const register = await request(app).post('/api/v1/auth/register/buyer').send(buyer);

    expect(register.status).toBe(201);
    expect(register.body.data.user).toMatchObject({
      email: buyer.email,
      role: 'buyer',
      accountStatus: 'pending_verification',
    });
    expect(register.body.data.simulatedEmail.link).toContain('/verify-email?token=');

    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: buyer.email, password: buyer.password });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const verify = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFromLink(register.body.data.simulatedEmail.link) });
    expect(verify.status).toBe(200);
    expect(verify.body.data.user.accountStatus).toBe('active');

    const agent = request.agent(app);
    const login = await agent
      .post('/api/v1/auth/login')
      .send({ email: buyer.email, password: buyer.password });

    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toEqual(expect.any(String));
    expect(login.body.data.user.accountStatus).toBe('active');
    expect(login.headers['set-cookie']?.[0]).toContain('refresh_token=');

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(buyer.email);

    const refresh = await agent.post('/api/v1/auth/refresh');
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).toEqual(expect.any(String));

    const logout = await agent.post('/api/v1/auth/logout');
    expect(logout.status).toBe(200);

    const afterLogout = await agent.post('/api/v1/auth/refresh');
    expect(afterLogout.status).toBe(401);
  });

  it('keeps a supplier pending approval after email verification', async () => {
    const register = await request(app).post('/api/v1/auth/register/supplier').send(supplier);

    expect(register.status).toBe(201);
    expect(register.body.data.user.role).toBe('supplier');
    expect(register.body.data.user.supplierApprovalStatus).toBe('pending');

    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFromLink(register.body.data.simulatedEmail.link) });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: supplier.email, password: supplier.password });

    expect(login.status).toBe(200);
    expect(login.body.data.user).toMatchObject({
      role: 'supplier',
      accountStatus: 'active',
      supplierApprovalStatus: 'pending',
    });
  });

  it('locks login after five failed attempts', async () => {
    const email = 'lockout-phase4@example.com';
    const password = 'Password123';
    const register = await request(app)
      .post('/api/v1/auth/register/buyer')
      .send({ email, password, fullName: 'Lockout Buyer', phone: '0913000000' });

    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFromLink(register.body.data.simulatedEmail.link) });

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const failed = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'WrongPassword1' });
      expect(failed.status).toBe(401);
    }

    const fifth = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPassword1' });
    expect(fifth.status).toBe(423);
    expect(fifth.body.error.code).toBe('ACCOUNT_LOCKED');

    const locked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password });
    expect(locked.status).toBe(423);
  });

  it('resets a password through the simulated email link', async () => {
    const email = 'reset-phase4@example.com';
    const oldPassword = 'OldPassword123';
    const newPassword = 'NewPassword456';
    const register = await request(app)
      .post('/api/v1/auth/register/buyer')
      .send({ email, password: oldPassword, fullName: 'Reset Buyer', phone: '0914000000' });

    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFromLink(register.body.data.simulatedEmail.link) });

    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.simulatedEmail.link).toContain('/reset-password?token=');

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: tokenFromLink(forgot.body.data.simulatedEmail.link), newPassword });
    expect(reset.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: newPassword });
    expect(newLogin.status).toBe(200);
  });
});
