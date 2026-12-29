import type { RequestHandler } from 'express';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { supplierProfiles, users } from '../db/schema/index.js';
import { AppError } from '../utils/app-error.js';
import type { JwtService } from './jwt-service.js';
import type { AuthPrincipal } from './types.js';

export function createAuthenticate(db: Database, jwtService: JwtService): RequestHandler {
  return async (req, res, next) => {
    const header = req.header('authorization');

    if (!header?.startsWith('Bearer ')) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    let payload;

    try {
      payload = jwtService.verifyAccessToken(token);
    } catch (error) {
      next(error);
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);

    if (!user) {
      next(new AppError(401, 'INVALID_TOKEN', 'The access token is invalid or has expired.'));
      return;
    }

    if (user.accountStatus === 'pending_verification') {
      next(new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before continuing.'));
      return;
    }
    if (user.accountStatus === 'suspended') {
      next(new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.'));
      return;
    }
    if (user.accountStatus === 'deactivated') {
      next(new AppError(403, 'ACCOUNT_DEACTIVATED', 'This account is deactivated.'));
      return;
    }

    let supplierApprovalStatus: AuthPrincipal['supplierApprovalStatus'];

    if (user.role === 'supplier') {
      const [profile] = await db
        .select({ approvalStatus: supplierProfiles.approvalStatus })
        .from(supplierProfiles)
        .where(eq(supplierProfiles.userId, user.id))
        .limit(1);
      supplierApprovalStatus = profile?.approvalStatus;
    }

    res.locals.auth = {
      userId: user.id,
      role: user.role,
      accountStatus: user.accountStatus,
      scope: payload.scope,
      supplierApprovalStatus,
    };

    next();
  };
}
