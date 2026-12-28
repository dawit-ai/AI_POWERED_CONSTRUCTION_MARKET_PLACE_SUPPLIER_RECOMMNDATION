import type { RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../utils/app-error.js';

export type ValidatedPart = 'body' | 'query' | 'params';

export type ValidatedRequest = Partial<Record<ValidatedPart, unknown>>;

export interface RequestSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validateRequest(schemas: RequestSchemas): RequestHandler {
  return (req, res, next) => {
    const validated: ValidatedRequest = { ...(res.locals.validated ?? {}) };

    for (const part of ['body', 'query', 'params'] as const) {
      const schema = schemas[part];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[part]);
      if (!result.success) {
        next(
          new AppError(422, 'VALIDATION_ERROR', 'Request validation failed.', result.error.issues),
        );
        return;
      }

      validated[part] = result.data;
      if (part === 'body') {
        req.body = result.data;
      }
    }

    res.locals.validated = validated;
    next();
  };
}

export function getValidated<T>(res: Response, part: ValidatedPart): T {
  return res.locals.validated?.[part] as T;
}
