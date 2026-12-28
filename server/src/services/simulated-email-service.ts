import { createHash, randomBytes } from 'node:crypto';

export type SimulatedEmailKind = 'verification' | 'password_reset';

export interface GeneratedEmailToken {
  token: string;
  tokenHash: string;
}

export interface SimulatedEmail {
  to: string;
  kind: SimulatedEmailKind;
  subject: string;
  link: string;
}

export function generateEmailToken(): GeneratedEmailToken {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function buildEmailLink(
  kind: SimulatedEmailKind,
  token: string,
  clientOrigin: string,
): string {
  const path = kind === 'verification' ? '/verify-email' : '/reset-password';
  return `${clientOrigin.replace(/\/$/, '')}${path}?token=${encodeURIComponent(token)}`;
}

export function createSimulatedEmail(
  kind: SimulatedEmailKind,
  to: string,
  token: string,
  clientOrigin: string,
): SimulatedEmail {
  return {
    to,
    kind,
    subject:
      kind === 'verification'
        ? 'Verify your Construction Marketplace email'
        : 'Reset your Construction Marketplace password',
    link: buildEmailLink(kind, token, clientOrigin),
  };
}
