import 'server-only';
import { getServerEnv } from '@/config/env';
import { STAFF_SECURITY_POLICY } from '@/config/security';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import type {
  AuthenticatedStaffContext,
  StaffAccountEntity,
  StaffSessionEntity,
} from '@/domain/admin/types';
import { hashOpaqueToken } from '@/domain/appointments/security';
import type { ActorType } from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';

export const STAFF_SESSION_COOKIE_NAME = 'eh_staff_session';
export const STAFF_MFA_PENDING_COOKIE_NAME = 'eh_staff_mfa_pending';

/**
 * Resolves the database session token, validates account status, idle & absolute
 * expiry, MFA assurance level, and loads authoritative roles & permissions live from PostgreSQL.
 */
export async function resolveAuthenticatedStaffContext(params: {
  readonly rawSessionToken: string;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly allowPreMfaSession?: boolean;
  readonly touchSessionActivity?: boolean;
  readonly clock?: Clock;
}): Promise<{
  readonly context: AuthenticatedStaffContext;
  readonly sessionRecord: StaffSessionEntity;
  readonly accountRecord: StaffAccountEntity;
} | null> {
  if (!params.rawSessionToken || params.rawSessionToken.length < 24) {
    return null;
  }

  const now = (params.clock ?? systemClock).now();
  const tokenHash = await hashOpaqueToken(params.rawSessionToken);
  const repos = params.uow.getReadRepositories();

  const session = await repos.staffSessions.findValidByTokenHash(tokenHash, now);
  if (!session) {
    return null;
  }

  const account = await repos.staffAccounts.findById(session.staffId);
  if (!account || account.accountStatus !== 'ACTIVE') {
    await repos.staffSessions.revokeById({
      sessionId: session.id,
      revokedAt: now,
      reason: 'account_inactive_or_missing',
    });
    return null;
  }

  const { roleCodes, permissions, anyRoleRequiresMfa } =
    await repos.roles.listEffectivePermissionCodesForStaff(account.id);

  if (roleCodes.length === 0) {
    return null;
  }

  const requiresMfaNow = account.mfaRequired || anyRoleRequiresMfa || account.mfaEnrolled;
  if (!params.allowPreMfaSession && requiresMfaNow) {
    if (session.assuranceLevel !== 'AAL2' || !session.mfaVerified) {
      return null;
    }
  }

  if (params.touchSessionActivity !== false && session.assuranceLevel === 'AAL2') {
    const env = getServerEnv();
    const idleMs = env.STAFF_SESSION_IDLE_MINUTES * 60 * 1000;
    const candidateIdle = new Date(
      Math.min(now.getTime() + idleMs, session.absoluteExpiresAt.getTime()),
    );
    await repos.staffSessions.touchActivity({
      sessionId: session.id,
      now,
      nextIdleExpiresAt: candidateIdle,
    });
  } else if (params.touchSessionActivity !== false && !requiresMfaNow) {
    const env = getServerEnv();
    const idleMs = env.STAFF_SESSION_IDLE_MINUTES * 60 * 1000;
    const candidateIdle = new Date(
      Math.min(now.getTime() + idleMs, session.absoluteExpiresAt.getTime()),
    );
    await repos.staffSessions.touchActivity({
      sessionId: session.id,
      now,
      nextIdleExpiresAt: candidateIdle,
    });
  }

  const context: AuthenticatedStaffContext = {
    sessionId: session.id,
    staff: {
      id: account.id,
      fullName: account.fullName,
      normalizedLoginIdentifier: account.normalizedLoginIdentifier,
      workEmail: account.workEmail,
      workPhoneE164: account.workPhoneE164,
      accountStatus: account.accountStatus,
      mfaRequired: account.mfaRequired || anyRoleRequiresMfa,
      mfaEnrolled: account.mfaEnrolled,
      linkedConsultantId: account.linkedConsultantId,
      preferredLocale: account.preferredLocale,
      lastLoginAtIso: account.lastLoginAt?.toISOString() ?? null,
      passwordChangedAtIso: account.passwordChangedAt?.toISOString() ?? null,
    },
    roles: roleCodes,
    permissions,
    session: {
      assuranceLevel: session.assuranceLevel,
      mfaVerified: session.mfaVerified,
      createdAtIso: session.createdAt.toISOString(),
      lastActivityAtIso: now.toISOString(),
      lastAuthenticatedAtIso: session.lastAuthenticatedAt.toISOString(),
      idleExpiresAtIso: session.idleExpiresAt.toISOString(),
      absoluteExpiresAtIso: session.absoluteExpiresAt.toISOString(),
    },
  };

  return {
    context,
    sessionRecord: session,
    accountRecord: account,
  };
}

export function hasStaffPermission(
  context: AuthenticatedStaffContext,
  permission: AdminPermissionCode,
): boolean {
  return context.permissions.includes(permission);
}

export function requireStaffPermission(
  context: AuthenticatedStaffContext,
  permission: AdminPermissionCode,
  correlationId: string,
): void {
  if (!hasStaffPermission(context, permission)) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId,
      internalMessage: `Staff member lacks required permission "${permission}".`,
    });
  }
}

export function requireAnyStaffPermission(
  context: AuthenticatedStaffContext,
  permissions: ReadonlyArray<AdminPermissionCode>,
  correlationId: string,
): void {
  if (!permissions.some((p) => hasStaffPermission(context, p))) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId,
      internalMessage: `Staff member lacks required permission from [${permissions.join(', ')}].`,
    });
  }
}

export function requireAllStaffPermissions(
  context: AuthenticatedStaffContext,
  permissions: ReadonlyArray<AdminPermissionCode>,
  correlationId: string,
): void {
  if (!permissions.every((p) => hasStaffPermission(context, p))) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId,
      internalMessage: `Staff member lacks all required permissions [${permissions.join(', ')}].`,
    });
  }
}

/**
 * Enforces resource-level consultant appointment scope so a signed-in CONSULTANT
 * cannot inspect appointments belonging to a different consultant (anti-IDOR).
 */
export function assertConsultantAppointmentScope(
  context: AuthenticatedStaffContext,
  targetAssignedConsultantId: string | null,
  correlationId: string,
): void {
  if (hasStaffPermission(context, 'appointments.read')) {
    return;
  }

  if (
    hasStaffPermission(context, 'appointments.read_assigned') &&
    context.staff.linkedConsultantId &&
    targetAssignedConsultantId === context.staff.linkedConsultantId
  ) {
    return;
  }

  throw new DomainError({
    code: 'ACCESS_DENIED',
    correlationId,
    internalMessage: 'Resource outside authenticated consultant appointment scope.',
  });
}

/**
 * Requires recent interactive authentication (`lastAuthenticatedAt`) before permitting
 * critical credential, MFA, or privilege-altering security mutations.
 */
export function requireRecentStaffAuthentication(
  context: AuthenticatedStaffContext,
  options: {
    readonly correlationId: string;
    readonly clock?: Clock;
    readonly maxAgeSeconds?: number;
  },
): void {
  const now = (options.clock ?? systemClock).now();
  const maxAgeSeconds =
    options.maxAgeSeconds ?? STAFF_SECURITY_POLICY.recentAuthenticationWindowSeconds;
  const lastAuthMs = new Date(context.session.lastAuthenticatedAtIso).getTime();
  if (Number.isNaN(lastAuthMs) || now.getTime() - lastAuthMs > maxAgeSeconds * 1000) {
    throw new DomainError({
      code: 'RECENT_AUTH_REQUIRED',
      correlationId: options.correlationId,
      internalMessage: 'Recent staff re-authentication required for sensitive security action.',
    });
  }
}

export function resolveAuditActorTypeFromRoles(
  roles: ReadonlyArray<string>,
): Extract<ActorType, 'reception_staff' | 'administrator'> {
  if (
    roles.length === 1 &&
    roles[0] === 'RECEPTIONIST'
  ) {
    return 'reception_staff';
  }
  return 'administrator';
}

export function isPrivilegedSecurityAdmin(roles: ReadonlyArray<string>): boolean {
  return roles.includes('SUPER_ADMIN');
}
