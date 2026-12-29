export const AUTH_CONFIG = {
  accessTokenExpiresIn: '15m',
  refreshTokenExpiresIn: '7d',
  refreshCookieName: 'refresh_token',
  refreshCookieMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  verificationTokenTtlMs: 24 * 60 * 60 * 1000,
  passwordResetTokenTtlMs: 60 * 60 * 1000,
  maxFailedLoginAttempts: 5,
  lockoutDurationMs: 15 * 60 * 1000,
  bcryptRounds: 10,
} as const;
