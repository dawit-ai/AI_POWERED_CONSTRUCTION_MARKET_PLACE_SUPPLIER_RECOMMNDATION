import type { ErrorRequestHandler } from 'express';
import { AppError } from '../utils/app-error.js';

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const isAppError = error instanceof AppError;
  const statusCode = isAppError ? error.statusCode : 500;
  const code = isAppError ? error.code : 'INTERNAL_SERVER_ERROR';
  const message = isAppError ? error.message : 'An unexpected server error occurred.';
  const requestId = res.locals.requestId as string | undefined;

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
      ...(isAppError && error.details !== undefined ? { details: error.details } : {}),
      requestId,
    },
  });
};
