import 'server-only';
import { getServerEnv } from '@/config/env';
import { STAFF_SECURITY_POLICY } from '@/config/security';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  hashStaffPassword,
  validateStaffPasswordStrength,
} from '@/domain/admin/password-hash';
import { isPrivilegedMfaRequiredRole } from '@/domain/admin/rbac';
import type {
  AuthenticatedStaffContext,
  StaffAccountEntity,
  StaffAccountStatus,
  StaffDirectoryItemDTO,
} from '@/domain/admin/types';
import {
  generateOpaqueAccessToken,
  hashOpaqueToken,
} from '@/domain/appointments/security';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { hashIdentifier } from '@/server/security/audit-log';
import type { Locale } from '@/types/i18n';
import {
  type StaffLoginConfigOverrides,
  normalizeLoginIdentifier,
  verifySecretTokenEqual,
} from './staff-authentication-service';
import {
  isPrivilegedSecurityAdmin,
  requireAllStaffPermissions,
  requireRecentStaffAuthentication,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

function toStaffDirectoryItemDTO(
  account: StaffAccountEntity,
  roles: ReadonlyArray<string>,
): StaffDirectoryItemDTO {
  return {
    id: account.id,
    fullName: account.fullName,
    workEmail: account.workEmail,
    workPhoneE164: account.workPhoneE164,
    accountStatus: account.accountStatus,
    roles,
    mfaRequired: account.mfaRequired,
    mfaEnrolled: account.mfaEnrolled,
    linkedConsultantId: account.linkedConsultantId,
    preferredLocale: account.preferredLocale,
    lastLoginAtIso: account.lastLoginAt?.toISOString() ?? null,
    createdAtIso: account.createdAt.toISOString(),
    version: account.version,
  };
}

/**
 * Prevents privilege escalation by blocking non-SUPER_ADMIN callers from assigning roles
 * that include any permission the caller does not currently possess.
 */
async function assertCallerCanAssignRoleCodes(params: {
  readonly caller: AuthenticatedStaffContext;
  readonly targetRoleCodes: ReadonlyArray<string>;
  readonly repos: ReturnType<UnitOfWorkManager['getReadRepositories']>;
  readonly correlationId: string;
}): Promise<{ readonly resolvedRolesRequireMfa: boolean }> {
  const normalizedCodes = Array.from(
    new Set(params.targetRoleCodes.map((c) => c.trim().toUpperCase())),
  );
  if (normalizedCodes.length === 0) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: params.correlationId,
      internalMessage: 'At least one approved operational role is required.',
    });
  }

  const allRoles = await params.repos.roles.listAllWithPermissions();
  let resolvedRolesRequireMfa = false;

  for (const roleCode of normalizedCodes) {
    const matched = allRoles.find((r) => r.role.code === roleCode);
    if (!matched || !matched.role.isApprovedForUse) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: params.correlationId,
        internalMessage: `Role "${roleCode}" does not exist or is not approved.`,
      });
    }

    if (matched.role.mfaRequired) {
      resolvedRolesRequireMfa = true;
    }

    if (!isPrivilegedSecurityAdmin(params.caller.roles)) {
      const lacksPermission = matched.permissions.some(
        (perm) => !params.caller.permissions.includes(perm),
      );
      if (lacksPermission || roleCode === 'SUPER_ADMIN') {
        throw new DomainError({
          code: 'ACCESS_DENIED',
          correlationId: params.correlationId,
          internalMessage: `Caller lacks scope to assign role "${roleCode}".`,
        });
      }
    }
  }

  return { resolvedRolesRequireMfa };
}

export async function listStaffDirectoryForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly search?: string;
    readonly status?: StaffAccountStatus;
    readonly roleCode?: string;
    readonly limit?: number;
    readonly offset?: number;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly items: ReadonlyArray<StaffDirectoryItemDTO>;
  readonly totalCount: number;
}> {
  requireStaffPermission(input.caller, 'staff.read', input.correlationId);
  const res = await uow.getReadRepositories().staffAccounts.listDirectory({
    search: input.search,
    status: input.status,
    roleCode: input.roleCode,
    pagination: {
      limit: Math.max(1, Math.min(input.limit ?? 20, 50)),
      offset: Math.max(0, input.offset ?? 0),
    },
  });

  return {
    items: res.items.map((entry) =>
      toStaffDirectoryItemDTO(entry.account, entry.roles),
    ),
    totalCount: res.totalCount,
  };
}

export async function getStaffAccountDetailForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly targetStaffId: string;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'staff.read', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const repos = uow.getReadRepositories();

  const account = await repos.staffAccounts.findById(input.targetStaffId);
  if (!account) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Staff account ${input.targetStaffId} not found.`,
    });
  }

  const [roleSummary, latestInvite, activeSessions, recentAudits] = await Promise.all([
    repos.roles.listEffectivePermissionCodesForStaff(account.id),
    repos.staffInvitations.findLatestForStaff(account.id),
    repos.staffSessions.listActiveForStaff(account.id, now),
    repos.auditEvents.listByResource('staff_account', account.id, {
      limit: 12,
      offset: 0,
    }),
  ]);

  return {
    account: toStaffDirectoryItemDTO(account, roleSummary.roleCodes),
    effectivePermissions: roleSummary.permissions,
    latestInvitation: latestInvite
      ? {
          id: latestInvite.id,
          deliveryChannel: latestInvite.deliveryChannel,
          deliveryState: latestInvite.deliveryState,
          intendedRoleCode: latestInvite.intendedRoleCode,
          expiresAtIso: latestInvite.expiresAt.toISOString(),
          acceptedAtIso: latestInvite.acceptedAt?.toISOString() ?? null,
          revokedAtIso: latestInvite.revokedAt?.toISOString() ?? null,
        }
      : null,
    activeSessions: activeSessions.map((s) => ({
      sessionId: s.id,
      isCurrentSession: s.id === input.caller.sessionId,
      assuranceLevel: s.assuranceLevel,
      mfaVerified: s.mfaVerified,
      createdAtIso: s.createdAt.toISOString(),
      lastActivityAtIso: s.lastActivityAt.toISOString(),
      idleExpiresAtIso: s.idleExpiresAt.toISOString(),
      absoluteExpiresAtIso: s.absoluteExpiresAt.toISOString(),
    })),
    recentAuditEvents: recentAudits.map((evt) => ({
      id: evt.id,
      action: evt.action,
      outcome: evt.outcome,
      correlationId: evt.correlationId,
      sanitizedMetadata: evt.sanitizedChangeMetadata,
      createdAtIso: evt.createdAt.toISOString(),
    })),
  };
}

export async function inviteStaffMember(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly fullName: string;
    readonly workEmail: string;
    readonly workPhoneE164?: string | null;
    readonly roleCode: string;
    readonly linkedConsultantId?: string | null;
    readonly preferredLocale?: Locale;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly staff: StaffDirectoryItemDTO;
  readonly invitationId: string;
  readonly expiresAtIso: string;
  readonly deliveryState: 'PENDING_MANUAL_HANDOFF' | 'DISPATCHED';
  /** Returned ONCE when email provider is unconfigured for authorised manual handoff. */
  readonly manualOnboardingPathWithFragment: string | null;
}> {
  requireAllStaffPermissions(
    input.caller,
    ['staff.invite', 'roles.assign'],
    input.correlationId,
  );
  requireRecentStaffAuthentication(input.caller, {
    correlationId: input.correlationId,
    clock: input.clock,
  });

  const now = (input.clock ?? systemClock).now();
  const normalizedEmail = normalizeLoginIdentifier(input.workEmail);
  const normalizedRole = input.roleCode.trim().toUpperCase();

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const existing =
        await repos.staffAccounts.findByNormalizedIdentifier(normalizedEmail);
      if (existing) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          patientMessageOverride: {
            en: 'A staff account already exists for that work email address.',
            te: 'ఈ పని ఇమెయిల్ చిరునామాతో ఇప్పటికే సిబ్బంది ఖాతా ఉంది.',
          },
          internalMessage: 'Duplicate work email on staff invitation.',
        });
      }

      const { resolvedRolesRequireMfa } = await assertCallerCanAssignRoleCodes({
        caller: input.caller,
        targetRoleCodes: [normalizedRole],
        repos,
        correlationId: input.correlationId,
      });

      if (normalizedRole === 'CONSULTANT' && input.linkedConsultantId) {
        const consultant = await repos.consultants.findById(input.linkedConsultantId);
        if (!consultant) {
          throw new DomainError({
            code: 'CONSULTANT_NOT_ELIGIBLE',
            correlationId: input.correlationId,
            internalMessage: 'Linked consultant ID does not exist.',
          });
        }
      }

      const account = await repos.staffAccounts.create({
        fullName: input.fullName.trim(),
        normalizedLoginIdentifier: normalizedEmail,
        workEmail: normalizedEmail,
        workPhoneE164: input.workPhoneE164 ?? null,
        accountStatus: 'INVITED',
        mfaRequired: resolvedRolesRequireMfa || isPrivilegedMfaRequiredRole([normalizedRole]),
        linkedConsultantId:
          normalizedRole === 'CONSULTANT' ? (input.linkedConsultantId ?? null) : null,
        preferredLocale: input.preferredLocale ?? 'en',
        invitedAt: now,
        activatedAt: null,
      });

      await repos.roles.replaceStaffRoles({
        staffId: account.id,
        nextRoleCodes: [normalizedRole],
        assignedByStaffId: input.caller.staff.id,
        now,
      });

      const rawInviteToken = generateOpaqueAccessToken();
      const tokenHash = await hashOpaqueToken(rawInviteToken);
      const expiresAt = new Date(
        now.getTime() + STAFF_SECURITY_POLICY.invitationExpirySeconds * 1000,
      );

      // External email providers remain intentionally unactivated in Prompt 14; use manual internal handoff honestly
      const invitation = await repos.staffInvitations.create({
        staffId: account.id,
        tokenHash,
        invitedEmail: normalizedEmail,
        intendedRoleCode: normalizedRole,
        invitedByStaffId: input.caller.staff.id,
        deliveryChannel: 'manual_internal',
        deliveryState: 'PENDING_MANUAL_HANDOFF',
        expiresAt,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'staff_invitation.created',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          invitationId: invitation.id,
          intendedRoleCode: normalizedRole,
          deliveryChannel: 'manual_internal',
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        staff: toStaffDirectoryItemDTO(account, [normalizedRole]),
        invitationId: invitation.id,
        expiresAtIso: expiresAt.toISOString(),
        deliveryState: 'PENDING_MANUAL_HANDOFF' as const,
        manualOnboardingPathWithFragment: `/admin/login?mode=accept-invitation#token=${rawInviteToken}`,
      };
    },
  );
}

export async function acceptStaffInvitation(
  input: {
    readonly rawInvitationToken: string;
    readonly password: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<
  | {
      readonly outcome: 'activated';
      readonly staffId: string;
      readonly rawSessionToken: string;
      readonly expiresAtIso: string;
    }
  | {
      readonly outcome: 'mfa_enrolment_required';
      readonly staffId: string;
      readonly rawPendingToken: string;
      readonly pendingExpiresAtIso: string;
    }
> {
  const now = (input.clock ?? systemClock).now();
  const env = getServerEnv();
  const iterations =
    input.configOverrides?.pbkdf2Iterations ?? env.STAFF_PASSWORD_PBKDF2_ITERATIONS;
  const minLength =
    input.configOverrides?.minPasswordLength ?? env.STAFF_PASSWORD_MIN_LENGTH;

  if (!input.rawInvitationToken || input.rawInvitationToken.length < 24) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: {
        en: 'Invalid or expired staff invitation token.',
        te: 'ఆహ్వాన టోకెన్ చెల్లుబాటు కాదు లేదా గడువు ముగిసింది.',
      },
      internalMessage: 'Malformed invitation token.',
    });
  }

  const tokenHash = await hashOpaqueToken(input.rawInvitationToken);

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const consumed = await repos.staffInvitations.consumeAtomicallyByTokenHash({
        tokenHash,
        acceptedAt: now,
      });

      if (!consumed) {
        await repos.authenticationAttempts.record({
          normalizedIdentifierHash: tokenHash.slice(0, 64),
          staffId: null,
          attemptType: 'invitation_accept',
          outcome: 'failure',
          failureReasonCode: 'invalid_expired_or_replayed',
          ipHash: input.ipHash ?? null,
          correlationId: input.correlationId,
        });

        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          patientMessageOverride: {
            en: 'This staff invitation link is invalid, already used, or has expired.',
            te: 'ఈ ఆహ్వాన లింక్ చెల్లుబాటు కాదు, ఇప్పటికే ఉపయోగించబడింది లేదా గడువు ముగిసింది.',
          },
          internalMessage: 'Invitation token invalid, expired, revoked, or replayed.',
        });
      }

      const account = await repos.staffAccounts.findById(consumed.staffId);
      if (!account || account.accountStatus !== 'INVITED') {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: 'Staff account is no longer in INVITED state.',
        });
      }

      const strength = validateStaffPasswordStrength(input.password, {
        minLength,
        forbiddenFragments: [
          account.workEmail.split('@')[0] ?? '',
          account.fullName,
        ],
      });
      if (!strength.valid) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          patientMessageOverride: {
            en: `Password must be at least ${minLength} characters and must not match your name, email, or common compromised phrases.`,
            te: `పాస్‌వర్డ్ కనీసం ${minLength} అక్షరాలు ఉండాలి.`,
          },
          internalMessage: `Invitation password failed strength check: ${strength.reasonCode}`,
        });
      }

      const hashed = await hashStaffPassword(input.password, iterations);
      await repos.staffCredentials.upsertCredential({
        staffId: account.id,
        passwordHash: hashed.encodedHash,
        hashAlgorithm: hashed.algorithm,
        hashParams: { iterations: hashed.iterations },
        passwordChangedAt: now,
        mustChangeOnNextLogin: false,
      });

      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: account.id,
        expectedVersion: account.version,
        accountStatus: 'ACTIVE',
        passwordChangedAt: now,
        activatedAt: now,
      });

      const roleSummary =
        await repos.roles.listEffectivePermissionCodesForStaff(account.id);
      const mustEnrolMfa = account.mfaRequired || roleSummary.anyRoleRequiresMfa;

      const rawToken = generateOpaqueAccessToken();
      const sessionHash = await hashOpaqueToken(rawToken);

      await repos.auditEvents.append({
        actorType: 'administrator',
        actorId: account.id,
        action: 'staff_invitation.accepted',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          invitationId: consumed.id,
          requiresMfaEnrolment: mustEnrolMfa,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (mustEnrolMfa) {
        const pendingExpiry = new Date(
          now.getTime() + STAFF_SECURITY_POLICY.mfaChallengeTtlSeconds * 1000,
        );
        await repos.staffSessions.create({
          staffId: account.id,
          tokenHash: sessionHash,
          assuranceLevel: 'AAL1',
          mfaVerified: false,
          mfaVerifiedAt: null,
          lastAuthenticatedAt: now,
          idleExpiresAt: pendingExpiry,
          absoluteExpiresAt: pendingExpiry,
          createdByIpHash: input.ipHash ?? null,
        });
        return {
          outcome: 'mfa_enrolment_required' as const,
          staffId: account.id,
          rawPendingToken: rawToken,
          pendingExpiresAtIso: pendingExpiry.toISOString(),
        };
      }

      const idleSeconds =
        input.configOverrides?.idleTimeoutSeconds ?? env.STAFF_SESSION_IDLE_MINUTES * 60;
      const absoluteSeconds =
        input.configOverrides?.absoluteSessionSeconds ??
        env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60;
      const idleExpiresAt = new Date(now.getTime() + idleSeconds * 1000);
      const absoluteExpiresAt = new Date(now.getTime() + absoluteSeconds * 1000);

      await repos.staffSessions.create({
        staffId: account.id,
        tokenHash: sessionHash,
        assuranceLevel: 'AAL1',
        mfaVerified: false,
        mfaVerifiedAt: null,
        lastAuthenticatedAt: now,
        idleExpiresAt,
        absoluteExpiresAt,
        createdByIpHash: input.ipHash ?? null,
      });

      return {
        outcome: 'activated' as const,
        staffId: account.id,
        rawSessionToken: rawToken,
        expiresAtIso: absoluteExpiresAt.toISOString(),
      };
    },
  );
}

/**
 * Explicit one-time initial SUPER_ADMIN bootstrap protected against repeated execution,
 * default credentials, and unconfigured environments.
 */
export async function executeInitialSuperAdminBootstrap(
  input: {
    readonly bootstrapToken: string;
    readonly fullName: string;
    readonly workEmail: string;
    readonly password: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides & {
      readonly enableInitialAdminBootstrap?: boolean;
      readonly expectedBootstrapToken?: string;
    };
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly staffId: string;
  readonly workEmail: string;
  readonly rawPendingMfaEnrolmentToken: string;
  readonly pendingExpiresAtIso: string;
}> {
  const env = getServerEnv();
  const enabled =
    input.configOverrides?.enableInitialAdminBootstrap ??
    env.ENABLE_INITIAL_ADMIN_BOOTSTRAP;
  const expectedToken =
    input.configOverrides?.expectedBootstrapToken ?? env.ADMIN_BOOTSTRAP_TOKEN;

  if (!enabled || !expectedToken || expectedToken.length < 32) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage:
        'Initial administrator bootstrap is disabled or bootstrap token is unconfigured.',
    });
  }

  if (
    !input.bootstrapToken ||
    !verifySecretTokenEqual(input.bootstrapToken, expectedToken)
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Invalid initial administrator bootstrap token.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const minLength =
    input.configOverrides?.minPasswordLength ?? env.STAFF_PASSWORD_MIN_LENGTH;
  const iterations =
    input.configOverrides?.pbkdf2Iterations ??
    env.STAFF_PASSWORD_PBKDF2_ITERATIONS ??
    DEFAULT_PBKDF2_ITERATIONS;
  const normalizedEmail = normalizeLoginIdentifier(input.workEmail);

  const strength = validateStaffPasswordStrength(input.password, {
    minLength,
    forbiddenFragments: [normalizedEmail.split('@')[0] ?? '', input.fullName],
  });
  if (!strength.valid) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: `Bootstrap password failed strength policy: ${strength.reasonCode}`,
    });
  }

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const existingLock = await repos.systemBootstrapLocks.findByKey('initial_super_admin');
      const existingAdmins =
        await repos.staffAccounts.countActiveStaffByRole('SUPER_ADMIN');

      if (existingLock || existingAdmins > 0) {
        await repos.authenticationAttempts.record({
          normalizedIdentifierHash: await hashIdentifier(normalizedEmail),
          staffId: null,
          attemptType: 'bootstrap',
          outcome: 'failure',
          failureReasonCode: 'already_bootstrapped',
          ipHash: input.ipHash ?? null,
          correlationId: input.correlationId,
        });
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage:
            'Initial SUPER_ADMIN bootstrap has already been completed and is permanently locked.',
        });
      }

      const account = await repos.staffAccounts.create({
        fullName: input.fullName.trim(),
        normalizedLoginIdentifier: normalizedEmail,
        workEmail: normalizedEmail,
        workPhoneE164: null,
        accountStatus: 'ACTIVE',
        mfaRequired: true,
        linkedConsultantId: null,
        preferredLocale: 'en',
        invitedAt: now,
        activatedAt: now,
      });

      const lock = await repos.systemBootstrapLocks.acquireOnce({
        bootstrapKey: 'initial_super_admin',
        completedByStaffId: account.id,
        correlationId: input.correlationId,
      });
      if (!lock) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: 'Concurrent bootstrap attempt blocked cleanly.',
        });
      }

      const hashed = await hashStaffPassword(input.password, iterations);
      await repos.staffCredentials.upsertCredential({
        staffId: account.id,
        passwordHash: hashed.encodedHash,
        hashAlgorithm: hashed.algorithm,
        hashParams: { iterations: hashed.iterations },
        passwordChangedAt: now,
        mustChangeOnNextLogin: false,
      });

      await repos.roles.replaceStaffRoles({
        staffId: account.id,
        nextRoleCodes: ['SUPER_ADMIN'],
        assignedByStaffId: null,
        now,
      });

      const rawPendingToken = generateOpaqueAccessToken();
      const pendingHash = await hashOpaqueToken(rawPendingToken);
      const pendingExpiry = new Date(
        now.getTime() + STAFF_SECURITY_POLICY.mfaChallengeTtlSeconds * 1000,
      );

      await repos.staffSessions.create({
        staffId: account.id,
        tokenHash: pendingHash,
        assuranceLevel: 'AAL1',
        mfaVerified: false,
        mfaVerifiedAt: null,
        lastAuthenticatedAt: now,
        idleExpiresAt: pendingExpiry,
        absoluteExpiresAt: pendingExpiry,
        createdByIpHash: input.ipHash ?? null,
      });

      await repos.auditEvents.append({
        actorType: 'system',
        actorId: account.id,
        action: 'system.initial_super_admin_bootstrapped',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          bootstrapKey: 'initial_super_admin',
          mfaRequired: true,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        staffId: account.id,
        workEmail: account.workEmail,
        rawPendingMfaEnrolmentToken: rawPendingToken,
        pendingExpiresAtIso: pendingExpiry.toISOString(),
      };
    },
  );
}

/**
 * Non-enumerating public recovery request. Since external email delivery is intentionally
 * disabled in this phase, returns generic assistance guidance without fabricating delivery.
 */
export async function requestStaffPasswordRecovery(
  input: {
    readonly loginIdentifier: string;
    readonly emailDeliveryConfigured: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly accepted: true;
  readonly message: string;
}> {
  const normalized = normalizeLoginIdentifier(input.loginIdentifier);
  const identifierHash = await hashIdentifier(normalized);
  const readRepos = uow.getReadRepositories();
  const account = await readRepos.staffAccounts.findByNormalizedIdentifier(normalized);

  await readRepos.auditEvents.append({
    actorType: 'administrator',
    actorId: account?.id ?? null,
    action: 'staff_auth.password_recovery_requested',
    resourceType: 'staff_account',
    resourceId: account?.id ?? null,
    correlationId: input.correlationId,
    sanitizedChangeMetadata: {
      identifierHash: identifierHash.slice(0, 16),
      emailDeliveryConfigured: input.emailDeliveryConfigured,
    },
    outcome: 'success',
    ipHash: input.ipHash ?? null,
  });

  // Return uniform non-enumerating guidance; offline internal handoff requires SUPER_ADMIN action
  return {
    accepted: true,
    message:
      'If an eligible staff account matches that identifier and approved recovery delivery is active, recovery instructions will follow. Otherwise, contact an authorised Super Administrator directly for verified internal account recovery.',
  };
}

/**
 * Authorised internal password reset token creation by a Super Administrator when automated
 * email delivery is unconfigured or internal out-of-band verification occurred.
 */
export async function issueInternalPasswordResetForStaff(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly targetStaffId: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly resetPathWithFragment: string;
  readonly expiresAtIso: string;
}> {
  requireStaffPermission(input.caller, 'staff.update', input.correlationId);
  requireRecentStaffAuthentication(input.caller, {
    correlationId: input.correlationId,
    clock: input.clock,
  });

  if (input.caller.staff.id === input.targetStaffId) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Use Account Security to update your own password.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const rawToken = generateOpaqueAccessToken();
  const tokenHash = await hashOpaqueToken(rawToken);
  const expiresAt = new Date(
    now.getTime() + STAFF_SECURITY_POLICY.passwordResetExpirySeconds * 1000,
  );

  await uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const target = await repos.staffAccounts.findById(input.targetStaffId);
      if (!target || target.accountStatus === 'ARCHIVED') {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Target staff account missing or archived.',
        });
      }

      await repos.passwordResetTokens.revokeActiveForStaff(target.id, now);
      await repos.passwordResetTokens.create({
        staffId: target.id,
        tokenHash,
        deliveryChannel: 'manual_internal',
        requestedByStaffId: input.caller.staff.id,
        expiresAt,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'staff_auth.internal_password_reset_issued',
        resourceType: 'staff_account',
        resourceId: target.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          deliveryChannel: 'manual_internal',
          expiresAtIso: expiresAt.toISOString(),
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
    },
  );

  return {
    resetPathWithFragment: `/admin/login?mode=reset-password#token=${rawToken}`,
    expiresAtIso: expiresAt.toISOString(),
  };
}

export async function completeStaffPasswordResetWithToken(
  input: {
    readonly rawResetToken: string;
    readonly newPassword: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<{ readonly resetCompleted: true }> {
  const now = (input.clock ?? systemClock).now();
  const env = getServerEnv();
  const iterations =
    input.configOverrides?.pbkdf2Iterations ?? env.STAFF_PASSWORD_PBKDF2_ITERATIONS;
  const minLength =
    input.configOverrides?.minPasswordLength ?? env.STAFF_PASSWORD_MIN_LENGTH;

  if (!input.rawResetToken || input.rawResetToken.length < 24) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Invalid or expired password reset token.',
    });
  }

  const tokenHash = await hashOpaqueToken(input.rawResetToken);

  await uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const consumed = await repos.passwordResetTokens.consumeAtomicallyByTokenHash({
        tokenHash,
        now,
      });

      if (!consumed) {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          patientMessageOverride: {
            en: 'This recovery token is invalid, expired, or has already been used.',
            te: 'ఈ పాస్‌వర్డ్ రీసెట్ టోకెన్ చెల్లుబాటు కాదు లేదా గడువు ముగిసింది.',
          },
          internalMessage: 'Reset token invalid, consumed, or expired.',
        });
      }

      const account = await repos.staffAccounts.findById(consumed.staffId);
      if (
        !account ||
        account.accountStatus === 'DISABLED' ||
        account.accountStatus === 'ARCHIVED'
      ) {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          internalMessage: 'Account ineligible for password reset.',
        });
      }

      const strength = validateStaffPasswordStrength(input.newPassword, {
        minLength,
        forbiddenFragments: [
          account.workEmail.split('@')[0] ?? '',
          account.fullName,
        ],
      });
      if (!strength.valid) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage: `Reset password failed strength check: ${strength.reasonCode}`,
        });
      }

      const hashed = await hashStaffPassword(input.newPassword, iterations);
      await repos.staffCredentials.upsertCredential({
        staffId: account.id,
        passwordHash: hashed.encodedHash,
        hashAlgorithm: hashed.algorithm,
        hashParams: { iterations: hashed.iterations },
        passwordChangedAt: now,
        mustChangeOnNextLogin: false,
      });

      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: account.id,
        expectedVersion: account.version,
        passwordChangedAt: now,
      });

      const revokedCount = await repos.staffSessions.revokeAllForStaff({
        staffId: account.id,
        revokedAt: now,
        reason: 'password_reset_completed',
      });

      await repos.auditEvents.append({
        actorType: 'administrator',
        actorId: account.id,
        action: 'staff_auth.password_reset_completed',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { revokedActiveSessions: revokedCount },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
    },
  );

  return { resetCompleted: true };
}

const ALLOWED_STAFF_TRANSITIONS: Record<
  StaffAccountStatus,
  ReadonlyArray<StaffAccountStatus>
> = {
  INVITED: ['DISABLED', 'ARCHIVED'],
  ACTIVE: ['SUSPENDED', 'DISABLED', 'ARCHIVED'],
  SUSPENDED: ['ACTIVE', 'DISABLED', 'ARCHIVED'],
  DISABLED: ['ARCHIVED'],
  ARCHIVED: [],
};

export async function transitionStaffAccountStatus(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly targetStaffId: string;
    readonly nextStatus: StaffAccountStatus;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<StaffDirectoryItemDTO> {
  if (input.nextStatus === 'ACTIVE') {
    requireStaffPermission(input.caller, 'staff.reactivate', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'staff.suspend', input.correlationId);
  }

  requireRecentStaffAuthentication(input.caller, {
    correlationId: input.correlationId,
    clock: input.clock,
  });

  if (
    input.caller.staff.id === input.targetStaffId &&
    input.nextStatus !== 'ACTIVE'
  ) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: input.correlationId,
      patientMessageOverride: {
        en: 'You cannot suspend, disable, or archive your own signed-in administrator account.',
        te: 'మీరు ప్రస్తుతం లాగిన్ అయి ఉన్న మీ స్వంత నిర్వాహక ఖాతాను నిలిపివేయలేరు.',
      },
      internalMessage: 'Self-suspension/disabling prevented.',
    });
  }

  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const target = await repos.staffAccounts.findById(input.targetStaffId);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Target staff account not found.',
        });
      }

      if (!ALLOWED_STAFF_TRANSITIONS[target.accountStatus].includes(input.nextStatus)) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Transition from ${target.accountStatus} to ${input.nextStatus} is not permitted.`,
        });
      }

      const targetRoles = await repos.roles.listRolesForStaff(target.id);
      const roleCodes = targetRoles.map((r) => r.roleCode);

      if (
        target.accountStatus === 'ACTIVE' &&
        roleCodes.includes('SUPER_ADMIN') &&
        input.nextStatus !== 'ACTIVE'
      ) {
        const activeSuperAdmins =
          await repos.staffAccounts.countActiveStaffByRole('SUPER_ADMIN');
        if (activeSuperAdmins <= 1) {
          throw new DomainError({
            code: 'INVALID_STATUS_TRANSITION',
            correlationId: input.correlationId,
            patientMessageOverride: {
              en: 'Cannot deactivate the final active Super Administrator account.',
              te: 'చివరి సక్రియ సూపర్ అడ్మినిస్ట్రేటర్ ఖాతాను నిలిపివేయడం సాధ్యం కాదు.',
            },
            internalMessage: 'Final SUPER_ADMIN protection prevented deactivation.',
          });
        }
      }

      const updated = await repos.staffAccounts.updateWithOptimisticLock({
        staffId: target.id,
        expectedVersion: input.expectedVersion,
        accountStatus: input.nextStatus,
        ...(input.nextStatus === 'ACTIVE' ? { activatedAt: now, suspendedAt: null } : {}),
        ...(input.nextStatus === 'SUSPENDED' ? { suspendedAt: now } : {}),
        ...(input.nextStatus === 'DISABLED' ? { disabledAt: now } : {}),
        ...(input.nextStatus === 'ARCHIVED' ? { archivedAt: now } : {}),
      });

      if (input.nextStatus !== 'ACTIVE') {
        await repos.staffSessions.revokeAllForStaff({
          staffId: target.id,
          revokedAt: now,
          reason: `account_${input.nextStatus.toLowerCase()}`,
        });
        await repos.staffInvitations.revokeActiveForStaff(target.id, now);
        await repos.passwordResetTokens.revokeActiveForStaff(target.id, now);
      }

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: `staff_account.${input.nextStatus.toLowerCase()}`,
        resourceType: 'staff_account',
        resourceId: target.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: target.accountStatus,
          nextStatus: input.nextStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return toStaffDirectoryItemDTO(updated, roleCodes);
    },
  );
}

export async function assignStaffRolesForAccount(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly targetStaffId: string;
    readonly roleCodes: ReadonlyArray<string>;
    readonly expectedVersion: number;
    readonly linkedConsultantId?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<StaffDirectoryItemDTO> {
  requireStaffPermission(input.caller, 'roles.assign', input.correlationId);
  requireRecentStaffAuthentication(input.caller, {
    correlationId: input.correlationId,
    clock: input.clock,
  });

  const normalizedNextRoles = Array.from(
    new Set(input.roleCodes.map((c) => c.trim().toUpperCase())),
  );

  // Prevent self-privilege modification or self-demotion from SUPER_ADMIN
  if (input.caller.staff.id === input.targetStaffId) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      patientMessageOverride: {
        en: 'Staff members cannot modify their own assigned roles.',
        te: 'సిబ్బంది తమ స్వంత పాత్రలను తామే మార్చుకోలేరు.',
      },
      internalMessage: 'Self role modification attempted.',
    });
  }

  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const target = await repos.staffAccounts.findById(input.targetStaffId);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Target staff account missing.',
        });
      }

      const currentRoles = (await repos.roles.listRolesForStaff(target.id)).map(
        (r) => r.roleCode,
      );

      if (
        target.accountStatus === 'ACTIVE' &&
        currentRoles.includes('SUPER_ADMIN') &&
        !normalizedNextRoles.includes('SUPER_ADMIN')
      ) {
        const activeSuperAdmins =
          await repos.staffAccounts.countActiveStaffByRole('SUPER_ADMIN');
        if (activeSuperAdmins <= 1) {
          throw new DomainError({
            code: 'INVALID_STATUS_TRANSITION',
            correlationId: input.correlationId,
            patientMessageOverride: {
              en: 'Cannot remove SUPER_ADMIN from the final active Super Administrator.',
              te: 'చివరి సక్రియ సూపర్ అడ్మినిస్ట్రేటర్ నుండి పాత్రను తొలగించలేరు.',
            },
            internalMessage: 'Final SUPER_ADMIN role removal blocked.',
          });
        }
      }

      const { resolvedRolesRequireMfa } = await assertCallerCanAssignRoleCodes({
        caller: input.caller,
        targetRoleCodes: normalizedNextRoles,
        repos,
        correlationId: input.correlationId,
      });

      const updatedRoles = await repos.roles.replaceStaffRoles({
        staffId: target.id,
        nextRoleCodes: normalizedNextRoles,
        assignedByStaffId: input.caller.staff.id,
        now,
      });

      const nextLinkedConsultant = normalizedNextRoles.includes('CONSULTANT')
        ? input.linkedConsultantId !== undefined
          ? input.linkedConsultantId
          : target.linkedConsultantId
        : null;

      const updatedAccount = await repos.staffAccounts.updateWithOptimisticLock({
        staffId: target.id,
        expectedVersion: input.expectedVersion,
        mfaRequired:
          resolvedRolesRequireMfa ||
          isPrivilegedMfaRequiredRole(normalizedNextRoles),
        linkedConsultantId: nextLinkedConsultant,
      });

      // Revoke existing sessions if role scope changed so permissions re-evaluate strictly
      await repos.staffSessions.revokeAllForStaff({
        staffId: target.id,
        revokedAt: now,
        reason: 'role_assignment_updated',
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'staff_roles.updated',
        resourceType: 'staff_account',
        resourceId: target.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          previousRoles: currentRoles.join(','),
          nextRoles: updatedRoles.map((r) => r.roleCode).join(','),
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return toStaffDirectoryItemDTO(
        updatedAccount,
        updatedRoles.map((r) => r.roleCode),
      );
    },
  );
}

export async function updateOwnStaffProfile(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly fullName: string;
    readonly workPhoneE164?: string | null;
    readonly preferredLocale: Locale;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<StaffDirectoryItemDTO> {
  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const current = await repos.staffAccounts.findById(input.caller.staff.id);
      if (!current || current.accountStatus !== 'ACTIVE') {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          internalMessage: 'Active account required for profile update.',
        });
      }

      const updated = await repos.staffAccounts.updateWithOptimisticLock({
        staffId: current.id,
        expectedVersion: current.version,
        fullName: input.fullName.trim(),
        workPhoneE164: input.workPhoneE164 ?? null,
        preferredLocale: input.preferredLocale,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: current.id,
        action: 'staff_profile.updated',
        resourceType: 'staff_account',
        resourceId: current.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { preferredLocale: input.preferredLocale },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return toStaffDirectoryItemDTO(updated, input.caller.roles);
    },
  );
}
