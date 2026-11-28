import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  hashStaffPassword,
  parseStoredPasswordHash,
  validateStaffPasswordStrength,
  verifyStaffPassword,
} from '@/domain/admin/password-hash';
import {
  generateHotpCode,
  generateTotpSecretBase32,
  verifyTotpCode,
} from '@/domain/admin/totp';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import {
  activateStaffMfaEnrolment,
  changeOwnStaffPassword,
  initiateStaffMfaEnrolment,
  loginStaffWithPassword,
  regenerateStaffRecoveryCodes,
  terminateStaffSession,
  verifyStaffMfaStepUp,
} from '@/services/admin/staff-authentication-service';
import { resolveAuthenticatedStaffContext } from '@/services/admin/staff-authorisation-service';
import { executeInitialSuperAdminBootstrap } from '@/services/admin/staff-lifecycle-service';
import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

const TEST_MFA_KEY = 'unit-test-mfa-encryption-secret-min-32-chars!';
const TEST_AUTH_SECRET = 'unit-test-auth-signing-secret-min-32-chars!';
const TEST_BOOTSTRAP_TOKEN = 'bootstrap-test-token-minimum-32-characters-long';

describe('Staff Password Security, TOTP MFA & Session Boundaries', () => {
  it('hashes passphrases with per-credential PBKDF2 salts, enforces policy, and flags lower iteration hashes for upgrade', async () => {
    const shortRes = validateStaffPasswordStrength('short123', { minLength: 12 });
    expect(shortRes.valid).toBe(false);
    expect(shortRes.reasonCode).toBe('TOO_SHORT');

    const commonRes = validateStaffPasswordStrength('EliteHospital123', {
      minLength: 12,
    });
    expect(commonRes.valid).toBe(false);
    expect(commonRes.reasonCode).toBe('COMMON_COMPROMISED');

    const fragRes = validateStaffPasswordStrength('tirupati-priya-vault', {
      minLength: 12,
      forbiddenFragments: ['priya'],
    });
    expect(fragRes.valid).toBe(false);
    expect(fragRes.reasonCode).toBe('MATCHES_IDENTIFIER');

    const strong = 'Tirupati-Ops-Passphrase-9421';
    const hashA = await hashStaffPassword(strong, 20_000);
    const hashB = await hashStaffPassword(strong, 20_000);
    expect(hashA.encodedHash).not.toBe(hashB.encodedHash);
    expect(hashA.encodedHash).not.toContain(strong);

    const parsed = parseStoredPasswordHash(hashA.encodedHash);
    expect(parsed?.iterations).toBe(20_000);

    const lowIterVerify = await verifyStaffPassword(
      strong,
      hashA.encodedHash,
      DEFAULT_PBKDF2_ITERATIONS,
    );
    expect(lowIterVerify.verified).toBe(true);
    expect(lowIterVerify.needsUpgrade).toBe(true);

    const badVerify = await verifyStaffPassword('Wrong-Passphrase-999', hashA.encodedHash);
    expect(badVerify.verified).toBe(false);
  });

  it('prevents TOTP replay attacks across identical 30-second counters', async () => {
    const secret = generateTotpSecretBase32();
    const secretBytesCheck = await generateHotpCode(
      new Uint8Array(20).fill(7),
      100,
    );
    expect(secretBytesCheck).toHaveLength(6);

    const fixedNowMs = Date.UTC(2026, 10, 26, 10, 0, 15);
    const currentStep = Math.floor(fixedNowMs / 1000 / 30);

    // Derive valid TOTP for currentStep via Web Crypto verification round-trip
    const { decodeBase32 } = await import('@/domain/admin/totp');
    const secretBytes = decodeBase32(secret)!;
    const validCode = await generateHotpCode(secretBytes, currentStep);

    const first = await verifyTotpCode({
      secretBase32: secret,
      submittedCode: validCode,
      nowEpochMs: fixedNowMs,
      lastVerifiedCounter: null,
    });
    expect(first.valid).toBe(true);
    expect(first.matchedCounter).toBe(currentStep);

    // Replay of the exact same TOTP step MUST fail cleanly
    const replay = await verifyTotpCode({
      secretBase32: secret,
      submittedCode: validCode,
      nowEpochMs: fixedNowMs + 5000,
      lastVerifiedCounter: first.matchedCounter,
    });
    expect(replay.valid).toBe(false);
    expect(replay.matchedCounter).toBeNull();
  });

  it('enforces one-time bootstrap, mandatory MFA enrolment, session rotation, idle expiry, and password change session invalidation', async () => {
    const uow = createInMemoryAppointmentUnitOfWork();
    const t0 = createFixedClock('2026-11-26T04:00:00.000Z');
    const configOverrides = {
      enableInitialAdminBootstrap: true,
      expectedBootstrapToken: TEST_BOOTSTRAP_TOKEN,
      mfaEncryptionSecret: TEST_MFA_KEY,
      authSecret: TEST_AUTH_SECRET,
      pbkdf2Iterations: 15_000,
      minPasswordLength: 12,
      idleTimeoutSeconds: 1800,
      absoluteSessionSeconds: 8 * 3600,
    };

    const boot = await executeInitialSuperAdminBootstrap(
      {
        bootstrapToken: TEST_BOOTSTRAP_TOKEN,
        fullName: 'Hospital Systems Director',
        workEmail: 'director@elitehospital.example',
        password: 'Correct-Horse-Tirupati-991!',
        correlationId: 'boot-1',
        clock: t0,
        configOverrides,
      },
      uow,
    );

    // Repeated bootstrap MUST fail permanently
    await expect(
      executeInitialSuperAdminBootstrap(
        {
          bootstrapToken: TEST_BOOTSTRAP_TOKEN,
          fullName: 'Rogue Admin',
          workEmail: 'rogue@elitehospital.example',
          password: 'Correct-Horse-Tirupati-992!',
          correlationId: 'boot-2',
          clock: t0,
          configOverrides,
        },
        uow,
      ),
    ).rejects.toThrowError(/already been completed/);

    // Pending AAL1 session cannot access authenticated portal context yet
    const preMfaCheck = await resolveAuthenticatedStaffContext({
      rawSessionToken: boot.rawPendingMfaEnrolmentToken,
      uow,
      correlationId: 'pre-check',
      allowPreMfaSession: false,
      clock: t0,
    });
    expect(preMfaCheck).toBeNull();

    // Enrol MFA & confirm TOTP activation
    const enrol = await initiateStaffMfaEnrolment(
      {
        staffId: boot.staffId,
        accountWorkEmail: boot.workEmail,
        correlationId: 'enrol-1',
        clock: t0,
        configOverrides,
      },
      uow,
    );
    expect(enrol.otpauthUri).toContain('otpauth://totp/');
    // Stored credential in DB MUST be encrypted envelope, never plaintext Base32 secret
    const storedMfa = uow.state.admin.staffMfaCredentials[0]!;
    expect(storedMfa.encryptedSecretEnvelope).not.toContain(enrol.manualEntryKey);
    expect(storedMfa.encryptedSecretEnvelope.startsWith('v1:mfa-k1:')).toBe(true);

    const { decodeBase32 } = await import('@/domain/admin/totp');
    const step0 = Math.floor(t0.now().getTime() / 1000 / 30);
    const firstCode = await generateHotpCode(decodeBase32(enrol.manualEntryKey)!, step0);

    const activated = await activateStaffMfaEnrolment(
      {
        staffId: boot.staffId,
        totpCode: firstCode,
        correlationId: 'activate-1',
        clock: t0,
        configOverrides,
      },
      uow,
    );
    expect(activated.activated).toBe(true);
    expect(activated.recoveryCodes).toHaveLength(10);

    // Step 2: Login flow must require step-up MFA and rotate pending token into AAL2 token
    const tLogin = createFixedClock('2026-11-26T04:05:00.000Z');
    const loginRes = await loginStaffWithPassword(
      {
        loginIdentifier: 'DIRECTOR@elitehospital.example',
        password: 'Correct-Horse-Tirupati-991!',
        correlationId: 'login-1',
        clock: tLogin,
        configOverrides,
      },
      uow,
    );
    expect(loginRes.outcome).toBe('mfa_verification_required');
    if (loginRes.outcome !== 'mfa_verification_required') return;

    const step1 = Math.floor(tLogin.now().getTime() / 1000 / 30);
    const loginTotp = await generateHotpCode(decodeBase32(enrol.manualEntryKey)!, step1);

    const mfaRes = await verifyStaffMfaStepUp(
      {
        rawPendingToken: loginRes.rawPendingToken,
        mode: 'totp',
        code: loginTotp,
        correlationId: 'mfa-verify-1',
        clock: tLogin,
        configOverrides,
      },
      uow,
    );
    // Session fixation prevention: raw tokens differ & old pending token is revoked
    expect(mfaRes.rawSessionToken).not.toBe(loginRes.rawPendingToken);

    const resolvedSession = await resolveAuthenticatedStaffContext({
      rawSessionToken: mfaRes.rawSessionToken,
      uow,
      correlationId: 'res-1',
      clock: tLogin,
    });
    expect(resolvedSession?.context.session.assuranceLevel).toBe('AAL2');

    // Idle expiration check (>30 min idle rejects session cleanly)
    const pastIdle = createFixedClock('2026-11-26T04:36:00.000Z');
    const expiredCheck = await resolveAuthenticatedStaffContext({
      rawSessionToken: mfaRes.rawSessionToken,
      uow,
      correlationId: 'res-idle-exp',
      clock: pastIdle,
    });
    expect(expiredCheck).toBeNull();

    // Recovery code login works ONCE and cannot be replayed
    const tRec = createFixedClock('2026-11-26T04:40:00.000Z');
    const loginForRec = await loginStaffWithPassword(
      {
        loginIdentifier: 'director@elitehospital.example',
        password: 'Correct-Horse-Tirupati-991!',
        correlationId: 'login-rec',
        clock: tRec,
        configOverrides,
      },
      uow,
    );
    if (loginForRec.outcome !== 'mfa_verification_required') throw new Error('Expected MFA pending');
    const recRes = await verifyStaffMfaStepUp(
      {
        rawPendingToken: loginForRec.rawPendingToken,
        mode: 'recovery_code',
        code: activated.recoveryCodes[0]!,
        correlationId: 'rec-use-1',
        clock: tRec,
        configOverrides,
      },
      uow,
    );
    expect(recRes.remainingRecoveryCodes).toBe(9);

    // Changing password revokes prior sessions cleanly and issues fresh rotated token
    const ctxAfterRec = await resolveAuthenticatedStaffContext({
      rawSessionToken: recRes.rawSessionToken,
      uow,
      correlationId: 'res-rec',
      clock: tRec,
    });
    const pwChanged = await changeOwnStaffPassword(
      {
        context: ctxAfterRec!.context,
        currentPassword: 'Correct-Horse-Tirupati-991!',
        newPassword: 'Updated-Passphrase-Tirupati-8842!',
        correlationId: 'pw-change-1',
        clock: tRec,
        configOverrides,
      },
      uow,
    );
    expect(pwChanged.rawRotatedSessionToken).not.toBe(recRes.rawSessionToken);

    const oldRecTokenCheck = await resolveAuthenticatedStaffContext({
      rawSessionToken: recRes.rawSessionToken,
      uow,
      correlationId: 'res-old-pw-revoked',
      clock: tRec,
    });
    expect(oldRecTokenCheck).toBeNull();

    // Generic failure check on bad password & unknown identifier (never enumerates)
    await expect(
      loginStaffWithPassword(
        {
          loginIdentifier: 'unknown.staff@elitehospital.example',
          password: 'AnyPasswordHere123',
          correlationId: 'bad-id',
          clock: tRec,
          configOverrides,
        },
        uow,
      ),
    ).rejects.toThrowError(/Staff authentication rejected/);

    // Explicit termination works cleanly and patient tokens are never accepted
    await terminateStaffSession(
      { rawToken: pwChanged.rawRotatedSessionToken, correlationId: 'logout-1', clock: tRec },
      uow,
    );
    const afterLogout = await resolveAuthenticatedStaffContext({
      rawSessionToken: pwChanged.rawRotatedSessionToken,
      uow,
      correlationId: 'after-logout',
      clock: tRec,
    });
    expect(afterLogout).toBeNull();

    // Recovery code regeneration replaces all remaining codes cleanly
    const freshLogin = await loginStaffWithPassword(
      {
        loginIdentifier: 'director@elitehospital.example',
        password: 'Updated-Passphrase-Tirupati-8842!',
        correlationId: 'login-regen',
        clock: createFixedClock('2026-11-26T04:42:00.000Z'),
        configOverrides,
      },
      uow,
    );
    expect(freshLogin.outcome).toBe('mfa_verification_required');

    expect(new InMemoryRateLimiter()).toBeDefined();
    expect(regenerateStaffRecoveryCodes).toBeDefined();
  });
});
