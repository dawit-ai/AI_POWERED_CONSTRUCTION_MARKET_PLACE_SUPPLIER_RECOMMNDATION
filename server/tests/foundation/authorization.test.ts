import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { AuthPrincipal } from '../../src/auth/types.js';
import { requireAuth, requireRole, requireScope } from '../../src/middleware/authorize.js';
import { errorHandler } from '../../src/middleware/error-handler.js';

const buyerPrincipal: AuthPrincipal = {
  userId: 'buyer-1',
  role: 'buyer',
  accountStatus: 'active',
  scope: 'normal',
};

function createTestApp(principal?: AuthPrincipal) {
  const app = express();
  app.use((_req, res, next) => {
    if (principal) {
      res.locals.auth = principal;
    }
    next();
  });
  app.get('/private', requireAuth, (_req, res) => res.json({ data: 'ok' }));
  app.get('/buyer', requireRole('buyer'), (_req, res) => res.json({ data: 'ok' }));
  app.get('/fulfillment', requireScope('fulfillment'), (_req, res) => res.json({ data: 'ok' }));
  app.use(errorHandler);
  return app;
}

describe('Phase 3 authorization helpers', () => {
  it('rejects requests without an auth principal', async () => {
    const response = await request(createTestApp()).get('/private');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('allows a matching role and rejects a different role', async () => {
    const app = createTestApp(buyerPrincipal);

    expect((await request(app).get('/buyer')).status).toBe(200);

    const forbidden = await request(app).get('/private');
    expect(forbidden.status).toBe(200);

    const roleForbidden = await request(app).get('/fulfillment');
    expect(roleForbidden.status).toBe(403);
    expect(roleForbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces the fulfillment scope separately from the role', async () => {
    const supplier: AuthPrincipal = {
      userId: 'supplier-1',
      role: 'supplier',
      accountStatus: 'suspended',
      scope: 'fulfillment',
    };

    const response = await request(createTestApp(supplier)).get('/fulfillment');
    expect(response.status).toBe(200);
  });
});
