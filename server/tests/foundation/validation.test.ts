import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { requestId } from '../../src/middleware/request-id.js';
import { getValidated, validateRequest } from '../../src/middleware/validate.js';
import { successResponse } from '../../src/utils/api-response.js';

const app = express();
app.use(express.json());
app.use(requestId);
app.post(
  '/echo',
  validateRequest({ body: z.object({ name: z.string().min(1) }) }),
  (_req, res) => {
    res.json(successResponse(getValidated<{ name: string }>(res, 'body')));
  },
);
app.use(errorHandler);

describe('Phase 3 request validation', () => {
  it('accepts a valid body and exposes parsed data', async () => {
    const response = await request(app).post('/echo').send({ name: 'Cement' });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ name: 'Cement' });
  });

  it('returns the standard error envelope with validation details', async () => {
    const response = await request(app).post('/echo').send({ name: '' });

    expect(response.status).toBe(422);
    expect(response.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
    });
    expect(Array.isArray(response.body.error.details)).toBe(true);
    expect(response.body.error.requestId).toEqual(expect.any(String));
  });
});
