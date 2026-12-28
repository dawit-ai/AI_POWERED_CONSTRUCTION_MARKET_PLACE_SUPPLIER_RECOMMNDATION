import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { createRateLimiter } from '../../src/middleware/rate-limit.js';

describe('Phase 3 rate-limit base', () => {
  it('returns the standard rate-limit error after the configured limit', async () => {
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, limit: 2 }));
    app.get('/limited', (_req, res) => res.json({ data: 'ok' }));
    app.use(errorHandler);

    expect((await request(app).get('/limited')).status).toBe(200);
    expect((await request(app).get('/limited')).status).toBe(200);

    const response = await request(app).get('/limited');
    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
  });
});
