import type { RequestHandler } from 'express';
import type { AuthScope, UserRole } from '../auth/types.js';
import { AppError } from '../utils/app-error.js';

export const requireAuth: RequestHandler = (_req, res, next) => {
  if (!res.locals.auth) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }

  next();
};

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const auth = res.locals.auth;

    if (!auth) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    if (!roles.includes(auth.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}

export function requireScope(scope: AuthScope): RequestHandler {
  return (_req, res, next) => {
    const auth = res.locals.auth;

    if (!auth) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    if (auth.scope !== scope) {
      next(new AppError(403, 'FORBIDDEN', 'This session is not allowed to perform this action.'));
      return;
    }

    next();
  };
}

export const requireApprovedSupplier: RequestHandler = (_req, res, next) => {
  const auth = res.locals.auth;

  if (!auth) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }

  if (auth.role !== 'supplier' || auth.supplierApprovalStatus !== 'approved') {
    next(new AppError(403, 'SUPPLIER_NOT_APPROVED', 'Supplier approval is required.'));
    return;
  }

  next();
};
