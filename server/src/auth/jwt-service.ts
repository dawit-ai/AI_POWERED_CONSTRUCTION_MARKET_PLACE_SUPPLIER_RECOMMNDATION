import jwt, { type JwtPayload } from 'jsonwebtoken';
import { AUTH_CONFIG } from '../config/auth.js';
import { AppError } from '../utils/app-error.js';
import type { AuthPrincipal, AuthScope, UserRole } from './types.js';

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: UserRole;
  scope: AuthScope;
  type: 'access';
}

export interface RefreshTokenPayload extends JwtPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

function invalidToken(): AppError {
  return new AppError(401, 'INVALID_TOKEN', 'The token is invalid or has expired.');
}

export class JwtService {
  constructor(
    private readonly accessSecret: string,
    private readonly refreshSecret: string,
  ) {}

  signAccessToken(principal: AuthPrincipal): string {
    return jwt.sign(
      {
        role: principal.role,
        scope: principal.scope,
        type: 'access',
      },
      this.accessSecret,
      {
        subject: principal.userId,
        expiresIn: AUTH_CONFIG.accessTokenExpiresIn,
      },
    );
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const payload = jwt.verify(token, this.accessSecret);
      if (
        typeof payload === 'string' ||
        payload.type !== 'access' ||
        typeof payload.sub !== 'string' ||
        typeof payload.role !== 'string' ||
        typeof payload.scope !== 'string'
      ) {
        throw invalidToken();
      }

      return payload as AccessTokenPayload;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw invalidToken();
    }
  }

  signRefreshToken(userId: string, tokenId: string): string {
    return jwt.sign({ type: 'refresh' }, this.refreshSecret, {
      subject: userId,
      jwtid: tokenId,
      expiresIn: AUTH_CONFIG.refreshTokenExpiresIn,
    });
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    try {
      const payload = jwt.verify(token, this.refreshSecret);
      if (
        typeof payload === 'string' ||
        payload.type !== 'refresh' ||
        typeof payload.sub !== 'string' ||
        typeof payload.jti !== 'string'
      ) {
        throw invalidToken();
      }

      return payload as RefreshTokenPayload;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw invalidToken();
    }
  }
}
