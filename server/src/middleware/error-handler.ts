import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/app-error.js';

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const isZodError = error instanceof ZodError;
  const isAppError = error instanceof AppError;
  const isMulterError = error instanceof Error && error.name === 'MulterError';
  const statusCode = isAppError ? error.statusCode : isZodError ? 422 : isMulterError ? 400 : 500;
  const code = isAppError
    ? error.code
    : isZodError
      ? 'VALIDATION_ERROR'
      : isMulterError
        ? 'UPLOAD_ERROR'
        : 'INTERNAL_SERVER_ERROR';
  const message = isAppError
    ? error.message
    : isZodError
      ? 'Request validation failed.'
      : isMulterError
        ? 'The uploaded file could not be processed.'
        : 'An unexpected server error occurred.';
  const details = isAppError ? error.details : isZodError ? error.issues : undefined;
  const requestId = res.locals.requestId;

  if (statusCode >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        type: 'unhandled_error',
        requestId,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      }),
    );
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      requestId,
    },
  });
};
