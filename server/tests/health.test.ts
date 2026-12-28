import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({
  apiPrefix: '/api/v1',
  clientOrigin: 'http://localhost:5173',
  logRequests: false,
});

describe('Phase 1 API foundation', () => {
  it('returns the health envelope and a request id', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      status: 'ok',
      service: 'construction-material-marketplace-api',
      version: '0.1.0',
    });
    expect(response.body.data.timestamp).toEqual(expect.any(String));
    expect(response.headers['x-request-id']).toEqual(expect.any(String));
  });

  it('preserves a safe incoming request id', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('x-request-id', 'phase-1-smoke-test');

    expect(response.headers['x-request-id']).toBe('phase-1-smoke-test');
  });

  it('returns the standard error envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/unknown-route');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Route GET /api/v1/unknown-route was not found.',
    });
    expect(response.body.error.requestId).toEqual(expect.any(String));
  });

  it('does not expose a response without the configured API prefix', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
