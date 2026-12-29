import type { Response } from 'express';
import { AUTH_CONFIG } from '../config/auth.js';

interface CookieOptions {
  secure: boolean;
  path: string;
}

export function setRefreshCookie(res: Response, token: string, options: CookieOptions): void {
  res.cookie(AUTH_CONFIG.refreshCookieName, token, {
    httpOnly: true,
    secure: options.secure,
    sameSite: 'lax',
    path: options.path,
    maxAge: AUTH_CONFIG.refreshCookieMaxAgeMs,
  });
}

export function clearRefreshCookie(res: Response, options: CookieOptions): void {
  res.clearCookie(AUTH_CONFIG.refreshCookieName, {
    httpOnly: true,
    secure: options.secure,
    sameSite: 'lax',
    path: options.path,
  });
}
