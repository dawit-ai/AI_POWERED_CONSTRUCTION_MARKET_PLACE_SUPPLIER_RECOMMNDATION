import { randomUUID } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { AUTH_CONFIG } from '../config/auth.js';
import type { Database } from '../db/client.js';
import {
  buyerProfiles,
  passwordResetTokens,
  refreshTokens,
  supplierProfiles,
  users,
  verificationTokens,
} from '../db/schema/index.js';
import { createSimulatedEmail, generateEmailToken, hashToken, type SimulatedEmail } from '../services/simulated-email-service.js';
import { AppError } from '../utils/app-error.js';
import type { JwtService } from './jwt-service.js';
import { hashPassword, verifyPassword } from './password-service.js';
import type { AccountStatus, AuthPrincipal, UserRole } from './types.js';

type UserRow = typeof users.$inferSelect;

export interface AuthRequestContext {
  userAgent?: string;
  ipAddress?: string;
}

export interface RegisterBuyerInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

export interface RegisterSupplierInput {
  email: string;
  password: string;
  ownerName: string;
  businessName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
  tin: string;
  licenseNumber: string;
}

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerifiedAt: Date | null;
  supplierApprovalStatus?: 'pending' | 'approved' | 'rejected';
}

export interface RegistrationResult {
  user: PublicUser;
  simulatedEmail: SimulatedEmail | null;
}

export interface AuthSessionResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

export interface SimulatedEmailResult {
  simulatedEmail: SimulatedEmail | null;
}

interface AuthServiceOptions {
  db: Database;
  jwtService: JwtService;
  demoMode: boolean;
  clientOrigin: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}

export class AuthService {
  private readonly db: Database;
  private readonly jwtService: JwtService;
  private readonly demoMode: boolean;
  private readonly clientOrigin: string;

  constructor(options: AuthServiceOptions) {
    this.db = options.db;
    this.jwtService = options.jwtService;
    this.demoMode = options.demoMode;
    this.clientOrigin = options.clientOrigin;
  }

  async registerBuyer(input: RegisterBuyerInput): Promise<RegistrationResult> {
    const email = normalizeEmail(input.email);
    const existing = await this.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.');
    }

    const passwordHash = await hashPassword(input.password);
    const { token, tokenHash } = generateEmailToken();
    const expiresAt = new Date(Date.now() + AUTH_CONFIG.verificationTokenTtlMs);

    try {
      const user = await this.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({
            email,
            passwordHash,
            role: 'buyer',
            accountStatus: 'pending_verification',
          })
          .returning();

        if (!created) {
          throw new AppError(500, 'USER_CREATION_FAILED', 'Unable to create the buyer account.');
        }

        await tx.insert(buyerProfiles).values({
          userId: created.id,
          fullName: input.fullName.trim(),
          phone: input.phone.trim(),
        });

        await tx.insert(verificationTokens).values({
          userId: created.id,
          tokenHash,
          expiresAt,
        });

        return created;
      });

      return {
        user: await this.toPublicUser(user),
        simulatedEmail: this.demoMode
          ? createSimulatedEmail('verification', user.email, token, this.clientOrigin)
          : null,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.');
      }
      throw error;
    }
  }

  async registerSupplier(input: RegisterSupplierInput): Promise<RegistrationResult> {
    const email = normalizeEmail(input.email);
    const existing = await this.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.');
    }

    const passwordHash = await hashPassword(input.password);
    const { token, tokenHash } = generateEmailToken();
    const expiresAt = new Date(Date.now() + AUTH_CONFIG.verificationTokenTtlMs);

    try {
      const user = await this.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({
            email,
            passwordHash,
            role: 'supplier',
            accountStatus: 'pending_verification',
          })
          .returning();

        if (!created) {
          throw new AppError(500, 'USER_CREATION_FAILED', 'Unable to create the supplier account.');
        }

        await tx.insert(supplierProfiles).values({
          userId: created.id,
          ownerName: input.ownerName.trim(),
          businessName: input.businessName.trim(),
          phone: input.phone.trim(),
          addressDescription: input.addressDescription.trim(),
          latitude: String(input.latitude),
          longitude: String(input.longitude),
          tin: input.tin.trim(),
          licenseNumber: input.licenseNumber.trim(),
        });

        await tx.insert(verificationTokens).values({
          userId: created.id,
          tokenHash,
          expiresAt,
        });

        return created;
      });

      return {
        user: await this.toPublicUser(user),
        simulatedEmail: this.demoMode
          ? createSimulatedEmail('verification', user.email, token, this.clientOrigin)
          : null,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.');
      }
      throw error;
    }
  }

  async verifyEmail(token: string): Promise<PublicUser> {
    const tokenHash = hashToken(token);
    const now = new Date();
    const [tokenRow] = await this.db
      .select()
      .from(verificationTokens)
      .where(
        and(
          eq(verificationTokens.tokenHash, tokenHash),
          isNull(verificationTokens.usedAt),
          gt(verificationTokens.expiresAt, now),
        ),
      )
      .limit(1);

    if (!tokenRow) {
      throw new AppError(400, 'INVALID_TOKEN', 'The verification link is invalid or has expired.');
    }

    const user = await this.findUserById(tokenRow.userId);
    if (!user) {
      throw new AppError(400, 'INVALID_TOKEN', 'The verification link is invalid or has expired.');
    }

    const [updated] = await this.db.transaction(async (tx) => {
      const [updatedUser] = await tx
        .update(users)
        .set({
          accountStatus: 'active',
          emailVerifiedAt: now,
          updatedAt: now,
        })
        .where(eq(users.id, user.id))
        .returning();

      await tx
        .update(verificationTokens)
        .set({ usedAt: now })
        .where(eq(verificationTokens.id, tokenRow.id));

      return [updatedUser];
    });

    if (!updated) {
      throw new AppError(500, 'VERIFICATION_FAILED', 'Unable to verify the account.');
    }

    return this.toPublicUser(updated);
  }

  async resendVerification(emailInput: string): Promise<SimulatedEmailResult> {
    const email = normalizeEmail(emailInput);
    const user = await this.findUserByEmail(email);

    if (!user || user.accountStatus !== 'pending_verification') {
      return { simulatedEmail: null };
    }

    const { token, tokenHash } = generateEmailToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + AUTH_CONFIG.verificationTokenTtlMs);

    await this.db.transaction(async (tx) => {
      await tx
        .update(verificationTokens)
        .set({ usedAt: now })
        .where(and(eq(verificationTokens.userId, user.id), isNull(verificationTokens.usedAt)));

      await tx.insert(verificationTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt,
      });
    });

    return {
      simulatedEmail: this.demoMode
        ? createSimulatedEmail('verification', user.email, token, this.clientOrigin)
        : null,
    };
  }

  async login(
    emailInput: string,
    password: string,
    context: AuthRequestContext,
  ): Promise<AuthSessionResult> {
    const email = normalizeEmail(emailInput);
    const user = await this.findUserByEmail(email);

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000);
      throw new AppError(
        423,
        'ACCOUNT_LOCKED',
        'Too many failed login attempts. Try again later.',
        { retryAfterSeconds },
      );
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);

    if (!passwordMatches) {
      const currentAttempts =
        user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedLoginAttempts;
      const nextAttempts = currentAttempts + 1;

      if (nextAttempts >= AUTH_CONFIG.maxFailedLoginAttempts) {
        await this.db
          .update(users)
          .set({
            failedLoginAttempts: 0,
            lockedUntil: new Date(now.getTime() + AUTH_CONFIG.lockoutDurationMs),
            updatedAt: now,
          })
          .where(eq(users.id, user.id));

        throw new AppError(
          423,
          'ACCOUNT_LOCKED',
          'Too many failed login attempts. Try again later.',
          { retryAfterSeconds: Math.ceil(AUTH_CONFIG.lockoutDurationMs / 1000) },
        );
      }

      await this.db
        .update(users)
        .set({
          failedLoginAttempts: nextAttempts,
          lockedUntil: null,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.accountStatus === 'pending_verification') {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before signing in.');
    }
    if (user.accountStatus === 'suspended') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.');
    }
    if (user.accountStatus === 'deactivated') {
      throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'This account is deactivated.');
    }

    await this.db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(eq(users.id, user.id));

    return this.issueSession(user, context);
  }

  async refresh(refreshToken: string, context: AuthRequestContext): Promise<AuthSessionResult> {
    const payload = this.jwtService.verifyRefreshToken(refreshToken);
    const tokenHash = hashToken(refreshToken);
    const now = new Date();

    const [storedToken] = await this.db
      .select()
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.tokenHash, tokenHash),
          eq(refreshTokens.userId, payload.sub),
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, now),
        ),
      )
      .limit(1);

    if (!storedToken) {
      throw new AppError(401, 'INVALID_TOKEN', 'The refresh token is invalid or has expired.');
    }

    const user = await this.findUserById(payload.sub);
    if (!user || user.accountStatus !== 'active') {
      throw new AppError(401, 'INVALID_TOKEN', 'The refresh token is invalid or has expired.');
    }

    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(eq(refreshTokens.id, storedToken.id));

    return this.issueSession(user, context);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const tokenHash = hashToken(refreshToken);
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
  }

  async forgotPassword(emailInput: string): Promise<SimulatedEmailResult> {
    const email = normalizeEmail(emailInput);
    const user = await this.findUserByEmail(email);

    if (!user || user.accountStatus !== 'active') {
      return { simulatedEmail: null };
    }

    const { token, tokenHash } = generateEmailToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + AUTH_CONFIG.passwordResetTokenTtlMs);

    await this.db.transaction(async (tx) => {
      await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));

      await tx.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt,
      });
    });

    return {
      simulatedEmail: this.demoMode
        ? createSimulatedEmail('password_reset', user.email, token, this.clientOrigin)
        : null,
    };
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = hashToken(token);
    const now = new Date();
    const [tokenRow] = await this.db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now),
        ),
      )
      .limit(1);

    if (!tokenRow) {
      throw new AppError(400, 'INVALID_TOKEN', 'The password reset link is invalid or has expired.');
    }

    const passwordHash = await hashPassword(newPassword);

    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          updatedAt: now,
        })
        .where(eq(users.id, tokenRow.userId));

      await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(eq(passwordResetTokens.id, tokenRow.id));

      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.userId, tokenRow.userId), isNull(refreshTokens.revokedAt)));
    });
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.findUserById(userId);
    if (!user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.');
    }

    return this.toPublicUser(user);
  }

  private async issueSession(
    user: UserRow,
    context: AuthRequestContext,
  ): Promise<AuthSessionResult> {
    const publicUser = await this.toPublicUser(user);
    const principal: AuthPrincipal = {
      userId: user.id,
      role: user.role,
      accountStatus: user.accountStatus,
      scope: 'normal',
      supplierApprovalStatus: publicUser.supplierApprovalStatus,
    };

    const accessToken = this.jwtService.signAccessToken(principal);
    const tokenId = randomUUID();
    const refreshToken = this.jwtService.signRefreshToken(user.id, tokenId);
    const refreshTokenExpiresAt = new Date(Date.now() + AUTH_CONFIG.refreshCookieMaxAgeMs);

    await this.db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshTokenExpiresAt,
      userAgent: context.userAgent,
      ipAddress: context.ipAddress,
    });

    return {
      user: publicUser,
      accessToken,
      refreshToken,
      refreshTokenExpiresAt,
    };
  }

  private async toPublicUser(user: UserRow): Promise<PublicUser> {
    let supplierApprovalStatus: PublicUser['supplierApprovalStatus'];

    if (user.role === 'supplier') {
      const [profile] = await this.db
        .select({ approvalStatus: supplierProfiles.approvalStatus })
        .from(supplierProfiles)
        .where(eq(supplierProfiles.userId, user.id))
        .limit(1);
      supplierApprovalStatus = profile?.approvalStatus;
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      accountStatus: user.accountStatus,
      emailVerifiedAt: user.emailVerifiedAt,
      ...(supplierApprovalStatus ? { supplierApprovalStatus } : {}),
    };
  }

  private async findUserByEmail(email: string): Promise<UserRow | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  private async findUserById(userId: string): Promise<UserRow | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    return user;
  }
}
