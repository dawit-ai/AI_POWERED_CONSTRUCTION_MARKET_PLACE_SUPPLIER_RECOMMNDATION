import { Router, type Request } from 'express';
import { AUTH_CONFIG } from '../config/auth.js';
import { createRateLimiter } from '../middleware/rate-limit.js';
import { getValidated, validateRequest } from '../middleware/validate.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { successResponse } from '../utils/api-response.js';
import { clearRefreshCookie, setRefreshCookie } from './auth-cookies.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerBuyerSchema,
  registerSupplierSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.schemas.js';
import type { AuthService } from './auth-service.js';
import type { RequestHandler } from 'express';

interface AuthRouterOptions {
  authService: AuthService;
  authenticate: RequestHandler;
  secureCookies: boolean;
  cookiePath: string;
}

function requestContext(req: Request) {
  return {
    userAgent: req.header('user-agent'),
    ipAddress: req.ip,
  };
}

export function createAuthRouter(options: AuthRouterOptions): Router {
  const router = Router();
  const { authService, authenticate, secureCookies, cookiePath } = options;

  router.use(createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }));

  router.post(
    '/register/buyer',
    validateRequest({ body: registerBuyerSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<AuthService['registerBuyer']>[0]>(res, 'body');
      const result = await authService.registerBuyer(input);
      res.status(201).json(successResponse(result));
    }),
  );

  router.post(
    '/register/supplier',
    validateRequest({ body: registerSupplierSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<Parameters<AuthService['registerSupplier']>[0]>(res, 'body');
      const result = await authService.registerSupplier(input);
      res.status(201).json(successResponse(result));
    }),
  );

  router.post(
    '/verify-email',
    validateRequest({ body: verifyEmailSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<{ token: string }>(res, 'body');
      const user = await authService.verifyEmail(input.token);
      res.json(successResponse({ user }));
    }),
  );

  router.post(
    '/resend-verification',
    validateRequest({ body: resendVerificationSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<{ email: string }>(res, 'body');
      const result = await authService.resendVerification(input.email);
      res.json(
        successResponse({
          message: 'If an account exists, a verification link has been generated.',
          ...result,
        }),
      );
    }),
  );

  router.post(
    '/login',
    validateRequest({ body: loginSchema }),
    asyncHandler(async (req, res) => {
      const input = getValidated<{ email: string; password: string }>(res, 'body');
      const session = await authService.login(input.email, input.password, requestContext(req));
      setRefreshCookie(res, session.refreshToken, { secure: secureCookies, path: cookiePath });

      res.json(
        successResponse({
          user: session.user,
          accessToken: session.accessToken,
          accessTokenExpiresIn: AUTH_CONFIG.accessTokenExpiresIn,
          refreshTokenExpiresAt: session.refreshTokenExpiresAt,
        }),
      );
    }),
  );

  router.post(
    '/refresh',
    asyncHandler(async (req, res) => {
      const token = req.cookies?.[AUTH_CONFIG.refreshCookieName] as string | undefined;

      if (!token) {
        throw new AppError(401, 'UNAUTHENTICATED', 'A refresh token is required.');
      }

      try {
        const session = await authService.refresh(token, requestContext(req));
        setRefreshCookie(res, session.refreshToken, { secure: secureCookies, path: cookiePath });

        res.json(
          successResponse({
            user: session.user,
            accessToken: session.accessToken,
            accessTokenExpiresIn: AUTH_CONFIG.accessTokenExpiresIn,
            refreshTokenExpiresAt: session.refreshTokenExpiresAt,
          }),
        );
      } catch (error) {
        clearRefreshCookie(res, { secure: secureCookies, path: cookiePath });
        throw error;
      }
    }),
  );

  router.post(
    '/logout',
    asyncHandler(async (req, res) => {
      const token = req.cookies?.[AUTH_CONFIG.refreshCookieName] as string | undefined;
      await authService.logout(token);
      clearRefreshCookie(res, { secure: secureCookies, path: cookiePath });
      res.json(successResponse({ success: true }));
    }),
  );

  router.post(
    '/forgot-password',
    validateRequest({ body: forgotPasswordSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<{ email: string }>(res, 'body');
      const result = await authService.forgotPassword(input.email);
      res.json(
        successResponse({
          message: 'If an account exists, a password reset link has been generated.',
          ...result,
        }),
      );
    }),
  );

  router.post(
    '/reset-password',
    validateRequest({ body: resetPasswordSchema }),
    asyncHandler(async (_req, res) => {
      const input = getValidated<{ token: string; newPassword: string }>(res, 'body');
      await authService.resetPassword(input.token, input.newPassword);
      res.json(successResponse({ success: true }));
    }),
  );

  router.get(
    '/me',
    authenticate,
    asyncHandler(async (_req, res) => {
      const user = await authService.getCurrentUser(res.locals.auth!.userId);
      res.json(successResponse({ user }));
    }),
  );

  return router;
}
