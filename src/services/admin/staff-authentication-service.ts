import 'server-only';
import { getServerEnv } from '@/config/env';
import { STAFF_SECURITY_POLICY } from '@/config/security';
import {
  burnDummyPasswordVerificationWork,
  constantTimeEqualBytes,
  hashStaffPassword,
  validateStaffPasswordStrength,
  verifyStaffPassword,
} from '@/domain/admin/password-hash';
import {
  buildTotpProvisioningUri,
  generateMfaRecoveryCodes,
  generateTotpSecretBase32,
  normalizeRecoveryCode,
  verifyTotpCode,
} from '@/domain/admin/totp';
import type {
  AuthenticatedStaffContext,
  SanitizedStaffSessionSummaryDTO,
} from '@/domain/admin/types';
import {
  createAesGcmFieldEncryptor,
  generateOpaqueAccessToken,
  hashOpaqueToken,
} from '@/domain/appointments/security';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { hashIdentifier } from '@/server/security/audit-log';
import type { Locale } from '@/types/i18n';
import {
  requireRecentStaffAuthentication,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

const GENERIC_LOGIN_FAILURE_MESSAGE = {
  en: 'Unable to verify those staff sign-in details. Please check your credentials or contact hospital administration.',
  te: 'లాగిన్ వివరాలు నిర్ధారించబడలేదు. దయచేసి మీ వివరాలను సరిచూడండి లేదా ఆసుపత్రి నిర్వాహకులను సంప్రదించండి.',
} as const;

const GENERIC_MFA_FAILURE_MESSAGE = {
  en: 'Invalid or already used verification code. Please check your authenticator app and try again.',
  te: 'సరైన ధృవీకరణ కోడ్‌ను నమోదు చేసి మళ్లీ ప్రయత్నించండి.',
} as const;

export function normalizeLoginIdentifier(raw: string): string {
  return raw.trim().toLowerCase();
}

async function deriveMfaAesKeyBytes(rawSecret: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(rawSecret),
  );
  return new Uint8Array(digest);
}

async function hashRecoveryCode(
  normalizedCode: string,
  hmacSecret: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`staff-recovery:${normalizedCode}`),
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface StaffLoginConfigOverrides {
  readonly mfaEncryptionSecret?: string;
  readonly authSecret?: string;
  readonly pbkdf2Iterations?: number;
  readonly minPasswordLength?: number;
  readonly idleTimeoutSeconds?: number;
  readonly absoluteSessionSeconds?: number;
  readonly maxConcurrentSessions?: number;
}

function resolveSecurityConfig(overrides?: StaffLoginConfigOverrides) {
  const env = getServerEnv();
  return {
    mfaEncryptionSecret: overrides?.mfaEncryptionSecret ?? env.STAFF_MFA_ENCRYPTION_KEY,
    authSecret: overrides?.authSecret ?? env.AUTH_SECRET,
    pbkdf2Iterations:
      overrides?.pbkdf2Iterations ?? env.STAFF_PASSWORD_PBKDF2_ITERATIONS,
    minPasswordLength: overrides?.minPasswordLength ?? env.STAFF_PASSWORD_MIN_LENGTH,
    idleTimeoutSeconds:
      overrides?.idleTimeoutSeconds ?? env.STAFF_SESSION_IDLE_MINUTES * 60,
    absoluteSessionSeconds:
      overrides?.absoluteSessionSeconds ?? env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60,
    maxConcurrentSessions:
      overrides?.maxConcurrentSessions ?? env.STAFF_MAX_CONCURRENT_SESSIONS,
  };
}

export async function loginStaffWithPassword(
  input: {
    readonly loginIdentifier: string;
    readonly password: string;
    readonly locale?: Locale;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<
  | {
      readonly outcome: 'authenticated';
      readonly rawSessionToken: string;
      readonly expiresAtIso: string;
      readonly staffId: string;
    }
  | {
      readonly outcome: 'mfa_verification_required';
      readonly rawPendingToken: string;
      readonly pendingExpiresAtIso: string;
    }
  | {
      readonly outcome: 'mfa_enrolment_required';
      readonly rawPendingToken: string;
      readonly pendingExpiresAtIso: string;
    }
> {
  const now = (input.clock ?? systemClock).now();
  const cfg = resolveSecurityConfig(input.configOverrides);
  const normalizedIdentifier = normalizeLoginIdentifier(input.loginIdentifier);
  const identifierHash = await hashIdentifier(
    `${cfg.authSecret ?? 'ident'}:${normalizedIdentifier}`,
  );

  const readRepos = uow.getReadRepositories();
  const recentFailures =
    await readRepos.authenticationAttempts.countRecentFailuresForIdentifier(
      identifierHash,
      new Date(now.getTime() - 15 * 60 * 1000),
    );
  if (recentFailures >= 10) {
    await readRepos.authenticationAttempts.record({
      normalizedIdentifierHash: identifierHash,
      staffId: null,
      attemptType: 'password_login',
      outcome: 'locked_out',
      failureReasonCode: 'identifier_cooldown_exceeded',
      ipHash: input.ipHash ?? null,
      correlationId: input.correlationId,
    });
    throw new DomainError({
      code: 'RATE_LIMIT_EXCEEDED',
      correlationId: input.correlationId,
      internalMessage: 'Too many failed sign-in attempts for identifier.',
    });
  }

  const account =
    await readRepos.staffAccounts.findByNormalizedIdentifier(normalizedIdentifier);
  const credential = account
    ? await readRepos.staffCredentials.findByStaffId(account.id)
    : null;

  if (!account || !credential || account.accountStatus !== 'ACTIVE') {
    await burnDummyPasswordVerificationWork(input.password, cfg.pbkdf2Iterations);
    await readRepos.authenticationAttempts.record({
      normalizedIdentifierHash: identifierHash,
      staffId: account?.id ?? null,
      attemptType: 'password_login',
      outcome: 'failure',
      failureReasonCode: !account
        ? 'account_not_found'
        : account.accountStatus !== 'ACTIVE'
          ? 'account_not_active'
          : 'credential_missing',
      ipHash: input.ipHash ?? null,
      correlationId: input.correlationId,
    });
    await readRepos.auditEvents.append({
      actorType: 'administrator',
      actorId: account?.id ?? null,
      action: 'staff_auth.login_failed',
      resourceType: 'staff_account',
      resourceId: account?.id ?? null,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        reason: !account ? 'unknown_identifier' : 'ineligible_or_invalid',
      },
      outcome: 'denied',
      ipHash: input.ipHash ?? null,
    });

    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: GENERIC_LOGIN_FAILURE_MESSAGE,
      internalMessage: 'Staff authentication rejected.',
    });
  }

  const passwordCheck = await verifyStaffPassword(
    input.password,
    credential.passwordHash,
    cfg.pbkdf2Iterations,
  );

  if (!passwordCheck.verified) {
    await readRepos.authenticationAttempts.record({
      normalizedIdentifierHash: identifierHash,
      staffId: account.id,
      attemptType: 'password_login',
      outcome: 'failure',
      failureReasonCode: 'password_mismatch',
      ipHash: input.ipHash ?? null,
      correlationId: input.correlationId,
    });
    await readRepos.auditEvents.append({
      actorType: 'administrator',
      actorId: account.id,
      action: 'staff_auth.login_failed',
      resourceType: 'staff_account',
      resourceId: account.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: { reason: 'invalid_password' },
      outcome: 'denied',
      ipHash: input.ipHash ?? null,
    });

    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: GENERIC_LOGIN_FAILURE_MESSAGE,
      internalMessage: 'Staff authentication password mismatch.',
    });
  }

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      if (passwordCheck.needsUpgrade) {
        const rehashed = await hashStaffPassword(input.password, cfg.pbkdf2Iterations);
        await repos.staffCredentials.upsertCredential({
          staffId: account.id,
          passwordHash: rehashed.encodedHash,
          hashAlgorithm: rehashed.algorithm,
          hashParams: { iterations: rehashed.iterations, upgraded: true },
          passwordChangedAt: credential.passwordChangedAt,
        });
      }

      const roleSummary =
        await repos.roles.listEffectivePermissionCodesForStaff(account.id);
      if (roleSummary.roleCodes.length === 0) {
        throw new DomainError({
          code: 'ACCESS_DENIED',
          correlationId: input.correlationId,
          patientMessageOverride: GENERIC_LOGIN_FAILURE_MESSAGE,
          internalMessage: 'Staff account has no active approved roles.',
        });
      }

      const mfaCred = await repos.staffMfa.findByStaffId(account.id);
      const mfaActive = Boolean(
        mfaCred && mfaCred.isVerifiedAndActive && mfaCred.revokedAt === null,
      );
      const mfaRequiredByPolicy =
        account.mfaRequired || roleSummary.anyRoleRequiresMfa || mfaActive;

      const rawToken = generateOpaqueAccessToken();
      const tokenHash = await hashOpaqueToken(rawToken);

      if (mfaActive) {
        const pendingExpiresAt = new Date(
          now.getTime() + STAFF_SECURITY_POLICY.mfaChallengeTtlSeconds * 1000,
        );
        await repos.staffSessions.create({
          staffId: account.id,
          tokenHash,
          assuranceLevel: 'AAL1',
          mfaVerified: false,
          mfaVerifiedAt: null,
          lastAuthenticatedAt: now,
          idleExpiresAt: pendingExpiresAt,
          absoluteExpiresAt: pendingExpiresAt,
          createdByIpHash: input.ipHash ?? null,
        });
        await repos.authenticationAttempts.record({
          normalizedIdentifierHash: identifierHash,
          staffId: account.id,
          attemptType: 'password_login',
          outcome: 'mfa_pending',
          failureReasonCode: null,
          ipHash: input.ipHash ?? null,
          correlationId: input.correlationId,
        });

        return {
          outcome: 'mfa_verification_required' as const,
          rawPendingToken: rawToken,
          pendingExpiresAtIso: pendingExpiresAt.toISOString(),
        };
      }

      if (mfaRequiredByPolicy && !mfaActive) {
        const pendingExpiresAt = new Date(
          now.getTime() + STAFF_SECURITY_POLICY.mfaChallengeTtlSeconds * 1000,
        );
        await repos.staffSessions.create({
          staffId: account.id,
          tokenHash,
          assuranceLevel: 'AAL1',
          mfaVerified: false,
          mfaVerifiedAt: null,
          lastAuthenticatedAt: now,
          idleExpiresAt: pendingExpiresAt,
          absoluteExpiresAt: pendingExpiresAt,
          createdByIpHash: input.ipHash ?? null,
        });
        await repos.authenticationAttempts.record({
          normalizedIdentifierHash: identifierHash,
          staffId: account.id,
          attemptType: 'password_login',
          outcome: 'mfa_pending',
          failureReasonCode: 'mfa_enrolment_required',
          ipHash: input.ipHash ?? null,
          correlationId: input.correlationId,
        });

        return {
          outcome: 'mfa_enrolment_required' as const,
          rawPendingToken: rawToken,
          pendingExpiresAtIso: pendingExpiresAt.toISOString(),
        };
      }

      const idleExpiresAt = new Date(now.getTime() + cfg.idleTimeoutSeconds * 1000);
      const absoluteExpiresAt = new Date(
        now.getTime() + cfg.absoluteSessionSeconds * 1000,
      );

      await repos.staffSessions.create({
        staffId: account.id,
        tokenHash,
        assuranceLevel: 'AAL1',
        mfaVerified: false,
        mfaVerifiedAt: null,
        lastAuthenticatedAt: now,
        idleExpiresAt,
        absoluteExpiresAt,
        createdByIpHash: input.ipHash ?? null,
      });

      await repos.staffSessions.enforceMaxConcurrentSessions({
        staffId: account.id,
        maxActiveSessions: cfg.maxConcurrentSessions,
        now,
      });

      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: account.id,
        expectedVersion: account.version,
        lastLoginAt: now,
      });

      await repos.authenticationAttempts.record({
        normalizedIdentifierHash: identifierHash,
        staffId: account.id,
        attemptType: 'password_login',
        outcome: 'success',
        failureReasonCode: null,
        ipHash: input.ipHash ?? null,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(roleSummary.roleCodes),
        actorId: account.id,
        action: 'staff_auth.login_succeeded',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { assuranceLevel: 'AAL1', mfaUsed: false },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        outcome: 'authenticated' as const,
        rawSessionToken: rawToken,
        expiresAtIso: absoluteExpiresAt.toISOString(),
        staffId: account.id,
      };
    },
  );
}

/**
 * Verifies a 6-digit TOTP or single-use recovery code against a pre-authenticated `AAL1`
 * MFA challenge session, atomically rotates the session token into a fresh `AAL2` session,
 * and prevents OTP replay via monotonic counter advancement.
 */
export async function verifyStaffMfaStepUp(
  input: {
    readonly rawPendingToken: string;
    readonly mode: 'totp' | 'recovery_code';
    readonly code: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly rawSessionToken: string;
  readonly expiresAtIso: string;
  readonly remainingRecoveryCodes?: number;
}> {
  const now = (input.clock ?? systemClock).now();
  const cfg = resolveSecurityConfig(input.configOverrides);

  if (!cfg.mfaEncryptionSecret || !cfg.authSecret) {
    throw new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'MFA encryption or authentication secret missing.',
    });
  }

  const pendingHash = await hashOpaqueToken(input.rawPendingToken);
  const readRepos = uow.getReadRepositories();
  const pendingSession = await readRepos.staffSessions.findValidByTokenHash(
    pendingHash,
    now,
  );
  if (!pendingSession) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
      internalMessage: 'MFA challenge session expired or missing.',
    });
  }

  const account = await readRepos.staffAccounts.findById(pendingSession.staffId);
  if (!account || account.accountStatus !== 'ACTIVE') {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
      internalMessage: 'Account ineligible for MFA completion.',
    });
  }

  const mfaCred = await readRepos.staffMfa.findByStaffId(account.id);
  if (!mfaCred || !mfaCred.isVerifiedAndActive || mfaCred.revokedAt !== null) {
    throw new DomainError({
      code: 'MFA_ENROLMENT_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'MFA is not active on this staff account.',
    });
  }

  const mfaAttemptHash = await hashIdentifier(
    `${cfg.authSecret}:mfa:${account.normalizedLoginIdentifier}`,
  );
  const recentMfaFailures =
    await readRepos.authenticationAttempts.countRecentFailuresForIdentifier(
      mfaAttemptHash,
      new Date(now.getTime() - 10 * 60 * 1000),
    );
  if (recentMfaFailures >= 8) {
    await readRepos.staffSessions.revokeById({
      sessionId: pendingSession.id,
      revokedAt: now,
      reason: 'mfa_lockout_exceeded',
    });
    await readRepos.authenticationAttempts.record({
      normalizedIdentifierHash: mfaAttemptHash,
      staffId: account.id,
      attemptType: input.mode === 'totp' ? 'totp_verify' : 'recovery_code',
      outcome: 'locked_out',
      failureReasonCode: 'mfa_attempt_limit_exceeded',
      ipHash: input.ipHash ?? null,
      correlationId: input.correlationId,
    });
    throw new DomainError({
      code: 'RATE_LIMIT_EXCEEDED',
      correlationId: input.correlationId,
      internalMessage: 'Too many failed MFA verification attempts for this challenge.',
    });
  }

  if (input.mode === 'totp') {
    const keyBytes = await deriveMfaAesKeyBytes(cfg.mfaEncryptionSecret);
    const decryptor = createAesGcmFieldEncryptor(mfaCred.keyVersion, keyBytes);
    const secretBase32 = await decryptor.decrypt(mfaCred.encryptedSecretEnvelope);

    const check = await verifyTotpCode({
      secretBase32,
      submittedCode: input.code,
      nowEpochMs: now.getTime(),
      lastVerifiedCounter: mfaCred.lastVerifiedCounter,
    });

    if (!check.valid || check.matchedCounter === null) {
      await readRepos.authenticationAttempts.record({
        normalizedIdentifierHash: mfaAttemptHash,
        staffId: account.id,
        attemptType: 'totp_verify',
        outcome: 'failure',
        failureReasonCode: 'invalid_or_replayed_totp',
        ipHash: input.ipHash ?? null,
        correlationId: input.correlationId,
      });
      throw new DomainError({
        code: 'VERIFICATION_REQUIRED',
        correlationId: input.correlationId,
        patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
        internalMessage: 'TOTP verification failed or matched previously used time step.',
      });
    }

    const matchedCounter = check.matchedCounter;

    return uow.inTransaction(
      { correlationId: input.correlationId, isolationLevel: 'read committed' },
      async (repos) => {
        const advanced = await repos.staffMfa.verifyAndAdvanceCounter({
          staffId: account.id,
          matchedCounter,
        });
        if (!advanced) {
          throw new DomainError({
            code: 'VERIFICATION_REQUIRED',
            correlationId: input.correlationId,
            patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
            internalMessage: 'Concurrent TOTP replay prevented.',
          });
        }

        await repos.staffSessions.revokeById({
          sessionId: pendingSession.id,
          revokedAt: now,
          reason: 'rotated_on_mfa_verification',
        });

        const rawNewToken = generateOpaqueAccessToken();
        const newTokenHash = await hashOpaqueToken(rawNewToken);
        const idleExpiresAt = new Date(now.getTime() + cfg.idleTimeoutSeconds * 1000);
        const absoluteExpiresAt = new Date(
          now.getTime() + cfg.absoluteSessionSeconds * 1000,
        );

        await repos.staffSessions.create({
          staffId: account.id,
          tokenHash: newTokenHash,
          assuranceLevel: 'AAL2',
          mfaVerified: true,
          mfaVerifiedAt: now,
          lastAuthenticatedAt: now,
          idleExpiresAt,
          absoluteExpiresAt,
          createdByIpHash: input.ipHash ?? null,
        });

        await repos.staffSessions.enforceMaxConcurrentSessions({
          staffId: account.id,
          maxActiveSessions: cfg.maxConcurrentSessions,
          now,
        });

        await repos.staffAccounts.updateWithOptimisticLock({
          staffId: account.id,
          expectedVersion: account.version,
          lastLoginAt: now,
        });

        const roleSummary =
          await repos.roles.listEffectivePermissionCodesForStaff(account.id);

        await repos.authenticationAttempts.record({
          normalizedIdentifierHash: mfaAttemptHash,
          staffId: account.id,
          attemptType: 'totp_verify',
          outcome: 'success',
          failureReasonCode: null,
          ipHash: input.ipHash ?? null,
          correlationId: input.correlationId,
        });

        await repos.auditEvents.append({
          actorType: resolveAuditActorTypeFromRoles(roleSummary.roleCodes),
          actorId: account.id,
          action: 'staff_auth.mfa_verified',
          resourceType: 'staff_account',
          resourceId: account.id,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: { assuranceLevel: 'AAL2', method: 'totp' },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });

        return {
          rawSessionToken: rawNewToken,
          expiresAtIso: absoluteExpiresAt.toISOString(),
        };
      },
    );
  }

  // Single-use recovery code consumption
  const normalizedRecovery = normalizeRecoveryCode(input.code);
  if (normalizedRecovery.length < 8) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
      internalMessage: 'Invalid recovery code format.',
    });
  }
  const codeHash = await hashRecoveryCode(normalizedRecovery, cfg.authSecret);

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const consumed = await repos.staffMfa.consumeRecoveryCodeAtomically({
        staffId: account.id,
        codeHash,
        consumedAt: now,
      });

      if (!consumed) {
        await repos.authenticationAttempts.record({
          normalizedIdentifierHash: mfaAttemptHash,
          staffId: account.id,
          attemptType: 'recovery_code',
          outcome: 'failure',
          failureReasonCode: 'invalid_or_consumed_recovery_code',
          ipHash: input.ipHash ?? null,
          correlationId: input.correlationId,
        });
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
          internalMessage: 'Recovery code invalid, revoked, or already consumed.',
        });
      }

      await repos.staffSessions.revokeById({
        sessionId: pendingSession.id,
        revokedAt: now,
        reason: 'rotated_on_recovery_code',
      });

      const rawNewToken = generateOpaqueAccessToken();
      const newTokenHash = await hashOpaqueToken(rawNewToken);
      const idleExpiresAt = new Date(now.getTime() + cfg.idleTimeoutSeconds * 1000);
      const absoluteExpiresAt = new Date(
        now.getTime() + cfg.absoluteSessionSeconds * 1000,
      );

      await repos.staffSessions.create({
        staffId: account.id,
        tokenHash: newTokenHash,
        assuranceLevel: 'AAL2',
        mfaVerified: true,
        mfaVerifiedAt: now,
        lastAuthenticatedAt: now,
        idleExpiresAt,
        absoluteExpiresAt,
        createdByIpHash: input.ipHash ?? null,
      });

      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: account.id,
        expectedVersion: account.version,
        lastLoginAt: now,
      });

      const remaining = await repos.staffMfa.countRemainingRecoveryCodes(account.id);
      const roleSummary =
        await repos.roles.listEffectivePermissionCodesForStaff(account.id);

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(roleSummary.roleCodes),
        actorId: account.id,
        action: 'staff_mfa.recovery_code_consumed',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { remainingRecoveryCodes: remaining },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        rawSessionToken: rawNewToken,
        expiresAtIso: absoluteExpiresAt.toISOString(),
        remainingRecoveryCodes: remaining,
      };
    },
  );
}

/**
 * Generates and encrypts a pending TOTP secret for first-time setup or MFA rotation.
 * Secret is returned ONCE for QR/manual entry and never exposed again after activation.
 */
export async function initiateStaffMfaEnrolment(
  input: {
    readonly staffId: string;
    readonly accountWorkEmail: string;
    readonly correlationId: string;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly manualEntryKey: string;
  readonly otpauthUri: string;
  readonly issuer: string;
}> {
  const now = (input.clock ?? systemClock).now();
  const cfg = resolveSecurityConfig(input.configOverrides);
  if (!cfg.mfaEncryptionSecret) {
    throw new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'STAFF_MFA_ENCRYPTION_KEY is not configured.',
    });
  }

  const secretBase32 = generateTotpSecretBase32();
  const keyBytes = await deriveMfaAesKeyBytes(cfg.mfaEncryptionSecret);
  const encryptor = createAesGcmFieldEncryptor('mfa-k1', keyBytes);
  const encryptedSecretEnvelope = await encryptor.encrypt(secretBase32);

  await uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      await repos.staffMfa.upsertPendingTotpSecret({
        staffId: input.staffId,
        encryptedSecretEnvelope,
        keyVersion: 'mfa-k1',
        now,
      });

      await repos.auditEvents.append({
        actorType: 'administrator',
        actorId: input.staffId,
        action: 'staff_mfa.enrolment_initiated',
        resourceType: 'staff_account',
        resourceId: input.staffId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { method: 'totp' },
        outcome: 'success',
      });
    },
  );

  const issuer = 'Elite Hospital Tirupati';
  return {
    manualEntryKey: secretBase32,
    otpauthUri: buildTotpProvisioningUri({
      issuer,
      accountLabel: input.accountWorkEmail,
      secretBase32,
    }),
    issuer,
  };
}

/**
 * Confirms the pending TOTP secret with a live authenticator code, generates one-time
 * single-use recovery codes (stored exclusively as HMAC hashes), activates MFA, and
 * promotes any active/pending session cleanly with session rotation.
 */
export async function activateStaffMfaEnrolment(
  input: {
    readonly staffId: string;
    readonly totpCode: string;
    readonly currentSessionIdToPromote?: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly activated: true;
  readonly recoveryCodes: ReadonlyArray<string>;
  readonly rawSessionToken: string;
  readonly expiresAtIso: string;
}> {
  const now = (input.clock ?? systemClock).now();
  const cfg = resolveSecurityConfig(input.configOverrides);
  if (!cfg.mfaEncryptionSecret || !cfg.authSecret) {
    throw new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'MFA encryption or authentication secret missing.',
    });
  }

  const readRepos = uow.getReadRepositories();
  const account = await readRepos.staffAccounts.findById(input.staffId);
  const pendingMfa = await readRepos.staffMfa.findByStaffId(input.staffId);
  if (!account || account.accountStatus !== 'ACTIVE' || !pendingMfa) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'No pending TOTP enrolment found for staff account.',
    });
  }

  const keyBytes = await deriveMfaAesKeyBytes(cfg.mfaEncryptionSecret);
  const decryptor = createAesGcmFieldEncryptor(pendingMfa.keyVersion, keyBytes);
  const secretBase32 = await decryptor.decrypt(pendingMfa.encryptedSecretEnvelope);

  const check = await verifyTotpCode({
    secretBase32,
    submittedCode: input.totpCode,
    nowEpochMs: now.getTime(),
    lastVerifiedCounter: pendingMfa.lastVerifiedCounter,
  });

  if (!check.valid || check.matchedCounter === null) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      patientMessageOverride: GENERIC_MFA_FAILURE_MESSAGE,
      internalMessage: 'TOTP activation code invalid or replayed.',
    });
  }

  const matchedCounter = check.matchedCounter;
  const rawRecoveryCodes = generateMfaRecoveryCodes(
    STAFF_SECURITY_POLICY.recoveryCodeCount,
  );
  const codeHashes = await Promise.all(
    rawRecoveryCodes.map((code) =>
      hashRecoveryCode(normalizeRecoveryCode(code), cfg.authSecret!),
    ),
  );
  const batchId = crypto.randomUUID();

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const activatedMfa = await repos.staffMfa.activateWithCounter({
        staffId: account.id,
        matchedCounter,
        verifiedAt: now,
      });
      if (!activatedMfa) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: 'Unable to activate TOTP due to counter replay or conflict.',
        });
      }

      await repos.staffMfa.replaceRecoveryCodes({
        staffId: account.id,
        codeHashes,
        generationBatchId: batchId,
        now,
      });

      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: account.id,
        expectedVersion: account.version,
        mfaEnrolled: true,
        lastLoginAt: now,
      });

      if (input.currentSessionIdToPromote) {
        await repos.staffSessions.revokeById({
          sessionId: input.currentSessionIdToPromote,
          revokedAt: now,
          reason: 'rotated_on_mfa_activation',
        });
      }

      const rawSessionToken = generateOpaqueAccessToken();
      const tokenHash = await hashOpaqueToken(rawSessionToken);
      const idleExpiresAt = new Date(now.getTime() + cfg.idleTimeoutSeconds * 1000);
      const absoluteExpiresAt = new Date(
        now.getTime() + cfg.absoluteSessionSeconds * 1000,
      );

      await repos.staffSessions.create({
        staffId: account.id,
        tokenHash,
        assuranceLevel: 'AAL2',
        mfaVerified: true,
        mfaVerifiedAt: now,
        lastAuthenticatedAt: now,
        idleExpiresAt,
        absoluteExpiresAt,
        createdByIpHash: input.ipHash ?? null,
      });

      await repos.auditEvents.append({
        actorType: 'administrator',
        actorId: account.id,
        action: 'staff_mfa.activated',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          recoveryCodesIssued: rawRecoveryCodes.length,
          batchId,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        activated: true as const,
        recoveryCodes: rawRecoveryCodes,
        rawSessionToken,
        expiresAtIso: absoluteExpiresAt.toISOString(),
      };
    },
  );
}

export async function regenerateStaffRecoveryCodes(
  input: {
    readonly context: AuthenticatedStaffContext;
    readonly currentPassword: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<{ readonly recoveryCodes: ReadonlyArray<string> }> {
  const now = (input.clock ?? systemClock).now();
  const cfg = resolveSecurityConfig(input.configOverrides);

  if (!cfg.authSecret) {
    throw new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'AUTH_SECRET required for recovery code hashing.',
    });
  }

  const readRepos = uow.getReadRepositories();
  const cred = await readRepos.staffCredentials.findByStaffId(input.context.staff.id);
  const mfa = await readRepos.staffMfa.findByStaffId(input.context.staff.id);
  if (!cred || !mfa || !mfa.isVerifiedAndActive || mfa.revokedAt !== null) {
    throw new DomainError({
      code: 'MFA_ENROLMENT_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Active MFA enrolment required before generating recovery codes.',
    });
  }

  const pwCheck = await verifyStaffPassword(
    input.currentPassword,
    cred.passwordHash,
    cfg.pbkdf2Iterations,
  );
  if (!pwCheck.verified) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Current password confirmation failed for recovery code regeneration.',
    });
  }

  const rawCodes = generateMfaRecoveryCodes(STAFF_SECURITY_POLICY.recoveryCodeCount);
  const codeHashes = await Promise.all(
    rawCodes.map((code) =>
      hashRecoveryCode(normalizeRecoveryCode(code), cfg.authSecret!),
    ),
  );
  const batchId = crypto.randomUUID();

  await uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      await repos.staffMfa.replaceRecoveryCodes({
        staffId: input.context.staff.id,
        codeHashes,
        generationBatchId: batchId,
        now,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.context.roles),
        actorId: input.context.staff.id,
        action: 'staff_mfa.recovery_codes_regenerated',
        resourceType: 'staff_account',
        resourceId: input.context.staff.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          batchId,
          recoveryCodesIssued: rawCodes.length,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
    },
  );

  return { recoveryCodes: rawCodes };
}

export async function revokeMfaForTargetStaff(
  input: {
    readonly actor: AuthenticatedStaffContext;
    readonly targetStaffId: string;
    readonly requireMfaStillRequired?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<void> {
  requireStaffPermission(input.actor, 'staff.suspend', input.correlationId);
  requireRecentStaffAuthentication(input.actor, {
    correlationId: input.correlationId,
    clock: input.clock,
  });

  if (input.actor.staff.id === input.targetStaffId) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Administrators cannot revoke their own MFA via target admin endpoint.',
    });
  }

  const now = (input.clock ?? systemClock).now();

  await uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const target = await repos.staffAccounts.findById(input.targetStaffId);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Staff account not found.',
        });
      }

      await repos.staffMfa.revokeMfaForStaff(target.id, now);
      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: target.id,
        expectedVersion: target.version,
        mfaEnrolled: false,
        mfaRequired: input.requireMfaStillRequired ?? target.mfaRequired,
      });
      await repos.staffSessions.revokeAllForStaff({
        staffId: target.id,
        revokedAt: now,
        reason: 'mfa_reset_by_admin',
      });
      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.actor.roles),
        actorId: input.actor.staff.id,
        action: 'staff_mfa.revoked',
        resourceType: 'staff_account',
        resourceId: target.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { revokerRoleCount: input.actor.roles.length },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
    },
  );
}

export async function changeOwnStaffPassword(
  input: {
    readonly context: AuthenticatedStaffContext;
    readonly currentPassword: string;
    readonly newPassword: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly configOverrides?: StaffLoginConfigOverrides;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly rawRotatedSessionToken: string;
  readonly expiresAtIso: string;
  readonly revokedOtherSessionsCount: number;
}> {
  const now = (input.clock ?? systemClock).now();
  const cfg = resolveSecurityConfig(input.configOverrides);

  const strength = validateStaffPasswordStrength(input.newPassword, {
    minLength: cfg.minPasswordLength,
    forbiddenFragments: [
      input.context.staff.workEmail.split('@')[0] ?? '',
      input.context.staff.fullName,
    ],
  });
  if (!strength.valid) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      patientMessageOverride: {
        en: `Password must be at least ${cfg.minPasswordLength} characters and must not match your name, email, or common compromised phrases.`,
        te: `పాస్‌వర్డ్ కనీసం ${cfg.minPasswordLength} అక్షరాలు కలిగి ఉండి, మీ పేరు లేదా సాధారణ పదాలకు భిన్నంగా ఉండాలి.`,
      },
      internalMessage: `Password policy check failed: ${strength.reasonCode}`,
    });
  }

  const readRepos = uow.getReadRepositories();
  const account = await readRepos.staffAccounts.findById(input.context.staff.id);
  const cred = await readRepos.staffCredentials.findByStaffId(input.context.staff.id);
  if (!account || !cred || account.accountStatus !== 'ACTIVE') {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Account ineligible for password update.',
    });
  }

  const currentValid = await verifyStaffPassword(
    input.currentPassword,
    cred.passwordHash,
    cfg.pbkdf2Iterations,
  );
  if (!currentValid.verified) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Current password confirmation failed.',
    });
  }

  const hashed = await hashStaffPassword(input.newPassword, cfg.pbkdf2Iterations);

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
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
        reason: 'password_changed',
      });

      // Rotate current user into a clean fresh session
      const rawRotatedSessionToken = generateOpaqueAccessToken();
      const newTokenHash = await hashOpaqueToken(rawRotatedSessionToken);
      const idleExpiresAt = new Date(now.getTime() + cfg.idleTimeoutSeconds * 1000);
      const absoluteExpiresAt = new Date(
        now.getTime() + cfg.absoluteSessionSeconds * 1000,
      );

      await repos.staffSessions.create({
        staffId: account.id,
        tokenHash: newTokenHash,
        assuranceLevel: input.context.session.assuranceLevel,
        mfaVerified: input.context.session.mfaVerified,
        mfaVerifiedAt: input.context.session.mfaVerified ? now : null,
        lastAuthenticatedAt: now,
        idleExpiresAt,
        absoluteExpiresAt,
        createdByIpHash: input.ipHash ?? null,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.context.roles),
        actorId: account.id,
        action: 'staff_auth.password_changed',
        resourceType: 'staff_account',
        resourceId: account.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { revokedPreviousSessions: revokedCount },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        rawRotatedSessionToken,
        expiresAtIso: absoluteExpiresAt.toISOString(),
        revokedOtherSessionsCount: Math.max(0, revokedCount - 1),
      };
    },
  );
}

export async function terminateStaffSession(
  input: {
    readonly rawToken: string;
    readonly staffId?: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<boolean> {
  if (!input.rawToken) {
    return false;
  }
  const now = (input.clock ?? systemClock).now();
  const tokenHash = await hashOpaqueToken(input.rawToken);

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const revoked = await repos.staffSessions.revokeByTokenHash({
        tokenHash,
        revokedAt: now,
        reason: 'user_logout',
      });

      if (revoked && input.staffId) {
        await repos.auditEvents.append({
          actorType: 'administrator',
          actorId: input.staffId,
          action: 'staff_auth.logout',
          resourceType: 'staff_session',
          resourceId: null,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: { terminated: true },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });
      }

      return revoked;
    },
  );
}

export async function listActiveSessionsForStaff(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly targetStaffId: string;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<SanitizedStaffSessionSummaryDTO>> {
  const isSelf = input.caller.staff.id === input.targetStaffId;
  if (!isSelf) {
    requireStaffPermission(input.caller, 'staff.read', input.correlationId);
  }

  const now = (input.clock ?? systemClock).now();
  const sessions = await uow
    .getReadRepositories()
    .staffSessions.listActiveForStaff(input.targetStaffId, now);

  return sessions.map((s) => ({
    sessionId: s.id,
    isCurrentSession: s.id === input.caller.sessionId,
    assuranceLevel: s.assuranceLevel,
    mfaVerified: s.mfaVerified,
    createdAtIso: s.createdAt.toISOString(),
    lastActivityAtIso: s.lastActivityAt.toISOString(),
    idleExpiresAtIso: s.idleExpiresAt.toISOString(),
    absoluteExpiresAtIso: s.absoluteExpiresAt.toISOString(),
  }));
}

export async function revokeStaffSessionsAction(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly scope: 'single_session' | 'other_own_sessions' | 'all_for_staff';
    readonly sessionId?: string;
    readonly targetStaffId?: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{ readonly revokedCount: number }> {
  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      if (input.scope === 'other_own_sessions') {
        const count = await repos.staffSessions.revokeAllForStaff({
          staffId: input.caller.staff.id,
          excludeSessionId: input.caller.sessionId,
          revokedAt: now,
          reason: 'user_revoked_other_sessions',
        });

        await repos.auditEvents.append({
          actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
          actorId: input.caller.staff.id,
          action: 'staff_sessions.revoked_others',
          resourceType: 'staff_account',
          resourceId: input.caller.staff.id,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: { revokedCount: count },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });
        return { revokedCount: count };
      }

      if (input.scope === 'all_for_staff') {
        const targetId = input.targetStaffId ?? '';
        requireStaffPermission(input.caller, 'staff.sessions.revoke', input.correlationId);
        if (targetId === input.caller.staff.id) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage: 'Use logout or other-sessions action to terminate own active session.',
          });
        }
        const count = await repos.staffSessions.revokeAllForStaff({
          staffId: targetId,
          revokedAt: now,
          reason: 'admin_revoked_all_sessions',
        });
        await repos.auditEvents.append({
          actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
          actorId: input.caller.staff.id,
          action: 'staff_sessions.revoked_all',
          resourceType: 'staff_account',
          resourceId: targetId,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: { revokedCount: count },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });
        return { revokedCount: count };
      }

      // Single session revocation (owner or admin with staff.sessions.revoke)
      if (!input.sessionId) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage: 'Session identifier is required.',
        });
      }
      const targetSession = await repos.staffSessions.findById(input.sessionId);
      if (!targetSession) {
        return { revokedCount: 0 };
      }

      const isOwner = targetSession.staffId === input.caller.staff.id;
      if (!isOwner) {
        requireStaffPermission(input.caller, 'staff.sessions.revoke', input.correlationId);
      }

      const revoked = await repos.staffSessions.revokeById({
        sessionId: targetSession.id,
        revokedAt: now,
        reason: isOwner ? 'user_revoked_session' : 'admin_revoked_session',
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'staff_sessions.revoked_single',
        resourceType: 'staff_session',
        resourceId: targetSession.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { revoked, isOwner },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return { revokedCount: revoked ? 1 : 0 };
    },
  );
}

/** Ensures constantTimeEqualBytes export can verify tokens/secrets safely elsewhere. */
export function verifySecretTokenEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(a), enc.encode(b));
}
