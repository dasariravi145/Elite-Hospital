import 'server-only';
import { cookies } from 'next/headers';
import { jwtVerify, SignJWT } from 'jose';
import { getServerEnv } from '@/config/env';
import { STAFF_SECURITY_POLICY } from '@/config/security';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { roleHasPermission } from '@/server/auth/types';
import {
  STAFF_MFA_PENDING_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  resolveAuthenticatedStaffContext,
} from '@/services/admin/staff-authorisation-service';
import type { AuthSession, AuthUser, Permission, StaffRole } from '@/types/auth';

export { STAFF_MFA_PENDING_COOKIE_NAME, STAFF_SESSION_COOKIE_NAME };

function getAuthSecretKey(): Uint8Array | null {
  const env = getServerEnv();
  if (!env.AUTH_SECRET) {
    return null;
  }
  return new TextEncoder().encode(env.AUTH_SECRET);
}

/**
 * Legacy-compatible JWT session token helper retained for unit contract continuity.
 * Authoritative runtime staff portal sessions use opaque tokens persisted as SHA-256
 * hashes inside `staff_sessions`.
 */
export async function createSignedStaffSessionToken(
  user: AuthUser,
  sessionId: string,
): Promise<string> {
  const secretKey = getAuthSecretKey();
  if (!secretKey) {
    throw new Error('AUTH_SECRET is not configured for staff session signing.');
  }

  return new SignJWT({
    sub: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    isActive: user.isActive,
    sid: sessionId,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime(`${STAFF_SECURITY_POLICY.absoluteSessionSeconds}s`)
    .setIssuer('elite-hospital-tirupati')
    .sign(secretKey);
}

export async function verifyStaffSessionToken(token: string): Promise<AuthSession | null> {
  const secretKey = getAuthSecretKey();
  if (!secretKey) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      issuer: 'elite-hospital-tirupati',
    });

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.displayName !== 'string' ||
      typeof payload.role !== 'string' ||
      typeof payload.sid !== 'string' ||
      payload.isActive !== true
    ) {
      return null;
    }

    const expMs = typeof payload.exp === 'number' ? payload.exp * 1000 : Date.now();

    return {
      user: {
        id: payload.sub,
        email: payload.email,
        displayName: payload.displayName,
        role: payload.role as StaffRole,
        isActive: true,
      },
      sessionId: payload.sid,
      expiresAt: new Date(expMs).toISOString(),
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedAdminContextFromServer(): Promise<{
  readonly context: AuthenticatedStaffContext | null;
  readonly databaseConfigured: boolean;
  readonly mfaPendingCookiePresent: boolean;
}> {
  const env = getServerEnv();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
  const hasMfaPending = Boolean(cookieStore.get(STAFF_MFA_PENDING_COOKIE_NAME)?.value);

  if (!env.DATABASE_URL) {
    return {
      context: null,
      databaseConfigured: false,
      mfaPendingCookiePresent: hasMfaPending,
    };
  }

  if (!rawToken) {
    return {
      context: null,
      databaseConfigured: true,
      mfaPendingCookiePresent: hasMfaPending,
    };
  }

  try {
    const resolved = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return resolveAuthenticatedStaffContext({
        rawSessionToken: rawToken,
        uow,
        correlationId: 'rsc-session-check',
        allowPreMfaSession: false,
        touchSessionActivity: true,
      });
    });

    return {
      context: resolved?.context ?? null,
      databaseConfigured: true,
      mfaPendingCookiePresent: hasMfaPending,
    };
  } catch {
    return {
      context: null,
      databaseConfigured: true,
      mfaPendingCookiePresent: hasMfaPending,
    };
  }
}

/**
 * Resolves the authoritative server-side HTTP-only staff session from PostgreSQL.
 * Fails closed if DATABASE_URL or session token is missing, expired, or revoked.
 */
export async function getServerStaffSession(): Promise<AuthSession | null> {
  const { context } = await getAuthenticatedAdminContextFromServer();
  if (!context) {
    return null;
  }

  return {
    user: {
      id: context.staff.id,
      email: context.staff.workEmail,
      displayName: context.staff.fullName,
      role: (context.roles[0] as StaffRole) ?? 'reception_staff',
      roles: context.roles,
      permissions: context.permissions,
      accountStatus: context.staff.accountStatus,
      linkedConsultantId: context.staff.linkedConsultantId,
      mfaRequired: context.staff.mfaRequired,
      mfaEnrolled: context.staff.mfaEnrolled,
      isActive: true,
    },
    sessionId: context.sessionId,
    expiresAt: context.session.absoluteExpiresAtIso,
    idleExpiresAt: context.session.idleExpiresAtIso,
    assuranceLevel: context.session.assuranceLevel,
    mfaVerified: context.session.mfaVerified,
    lastAuthenticatedAt: context.session.lastAuthenticatedAtIso,
  };
}

export async function requireStaffSession(
  requiredPermission?: Permission,
): Promise<AuthSession> {
  const session = await getServerStaffSession();
  if (!session) {
    throw new Error('UNAUTHORIZED_STAFF_ACCESS');
  }

  if (
    requiredPermission &&
    !roleHasPermission(session.user.role, requiredPermission)
  ) {
    throw new Error('FORBIDDEN_STAFF_ACTION');
  }

  return session;
}

export function buildStaffSessionSetCookieHeader(
  rawSessionToken: string,
  maxAgeSeconds: number,
  isProduction: boolean,
): string {
  const parts = [
    `${STAFF_SESSION_COOKIE_NAME}=${encodeURIComponent(rawSessionToken)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearStaffSessionCookieHeader(isProduction: boolean): string {
  const parts = [
    `${STAFF_SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildMfaPendingSetCookieHeader(
  rawPendingToken: string,
  isProduction: boolean,
): string {
  const parts = [
    `${STAFF_MFA_PENDING_COOKIE_NAME}=${encodeURIComponent(rawPendingToken)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${STAFF_SECURITY_POLICY.mfaChallengeTtlSeconds}`,
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearMfaPendingCookieHeader(isProduction: boolean): string {
  const parts = [
    `${STAFF_MFA_PENDING_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function getStaffCookieOptions(isProduction: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProduction,
    path: '/',
    maxAge: STAFF_SECURITY_POLICY.absoluteSessionSeconds,
  };
}
