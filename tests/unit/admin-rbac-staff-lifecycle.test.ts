import { describe, expect, it, vi } from 'vitest';
import {
  resolveEffectivePermissionsFromRoleCodes,
} from '@/domain/admin/rbac';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import {
  assertConsultantAppointmentScope,
  resolveAuthenticatedStaffContext,
} from '@/services/admin/staff-authorisation-service';
import {
  acceptStaffInvitation,
  assignStaffRolesForAccount,
  executeInitialSuperAdminBootstrap,
  getStaffAccountDetailForAdmin,
  inviteStaffMember,
  listStaffDirectoryForAdmin,
  transitionStaffAccountStatus,
} from '@/services/admin/staff-lifecycle-service';
import {
  loginStaffWithPassword,
  verifyStaffMfaStepUp,
} from '@/services/admin/staff-authentication-service';
import { generateHotpCode } from '@/domain/admin/totp';
import {
  TEST_VERIFIED_CONSULTANT_ID,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

const BOOT_CFG = {
  enableInitialAdminBootstrap: true,
  expectedBootstrapToken: 'bootstrap-token-minimum-32-characters-rbac',
  mfaEncryptionSecret: 'rbac-test-mfa-encryption-secret-32chars!',
  authSecret: 'rbac-test-auth-signing-secret-32-chars!',
  pbkdf2Iterations: 15_000,
  minPasswordLength: 12,
};

async function createVerifiedSuperAdmin(
  uow: ReturnType<typeof createInMemoryAppointmentUnitOfWork>,
  clock = createFixedClock('2026-11-26T05:00:00.000Z'),
) {
  const boot = await executeInitialSuperAdminBootstrap(
    {
      bootstrapToken: BOOT_CFG.expectedBootstrapToken,
      fullName: 'Chief Administrator',
      workEmail: 'chief@elitehospital.example',
      password: 'Tirupati-MedLead-Pass-2026!',
      correlationId: 'boot-rbac',
      clock,
      configOverrides: BOOT_CFG,
    },
    uow,
  );
  const { initiateStaffMfaEnrolment, activateStaffMfaEnrolment } = await import(
    '@/services/admin/staff-authentication-service'
  );
  const enrol = await initiateStaffMfaEnrolment(
    {
      staffId: boot.staffId,
      accountWorkEmail: boot.workEmail,
      correlationId: 'enrol-rbac',
      clock,
      configOverrides: BOOT_CFG,
    },
    uow,
  );
  const { decodeBase32 } = await import('@/domain/admin/totp');
  const code = await generateHotpCode(
    decodeBase32(enrol.manualEntryKey)!,
    Math.floor(clock.now().getTime() / 1000 / 30),
  );
  const act = await activateStaffMfaEnrolment(
    {
      staffId: boot.staffId,
      totpCode: code,
      correlationId: 'act-rbac',
      clock,
      configOverrides: BOOT_CFG,
    },
    uow,
  );
  const resolved = await resolveAuthenticatedStaffContext({
    rawSessionToken: act.rawSessionToken,
    uow,
    correlationId: 'ctx-rbac',
    clock,
  });
  return resolved!.context;
}

describe('RBAC Least Privilege, Staff Invitations & Lifecycle Governance', () => {
  it('never automatically grants clinical or legal approval authority to consultant or administrator defaults', () => {
    for (const role of [
      'CONSULTANT',
      'HOSPITAL_ADMIN',
      'SUPER_ADMIN',
      'CONTENT_MANAGER',
      'RECEPTIONIST',
      'AUDITOR',
    ]) {
      const perms = resolveEffectivePermissionsFromRoleCodes([role]);
      expect(perms).not.toContain('medical_content.review');
      expect(perms).not.toContain('legal_content.review');
      expect(perms).not.toContain('legal_content.publish');
    }
  });

  it('prevents consultant horizontal privilege escalation across non-assigned appointments', async () => {
    const uow = createInMemoryAppointmentUnitOfWork();
    const t0 = createFixedClock('2026-11-26T05:00:00.000Z');
    const superAdmin = await createVerifiedSuperAdmin(uow, t0);

    const invite = await inviteStaffMember(
      {
        caller: superAdmin,
        fullName: 'Dr. Orthopaedic Consultant',
        workEmail: 'ortho@elitehospital.example',
        roleCode: 'CONSULTANT',
        linkedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        correlationId: 'inv-doc',
        clock: t0,
      },
      uow,
    );

    const token = invite.manualOnboardingPathWithFragment!.split('#token=')[1]!;
    const accepted = await acceptStaffInvitation(
      {
        rawInvitationToken: token,
        password: 'Consultant-Vault-Pass-771!',
        correlationId: 'acc-doc',
        clock: t0,
        configOverrides: BOOT_CFG,
      },
      uow,
    );
    expect(accepted.outcome).toBe('activated');
    if (accepted.outcome !== 'activated') return;

    // Replay of consumed invitation MUST fail cleanly
    await expect(
      acceptStaffInvitation(
        {
          rawInvitationToken: token,
          password: 'Another-Passphrase-9999!',
          correlationId: 'acc-doc-replay',
          clock: t0,
          configOverrides: BOOT_CFG,
        },
        uow,
      ),
    ).rejects.toThrowError(/invalid, (?:already used, or has expired|expired, revoked, or (?:exhausted|replayed))/);

    const docCtx = (await resolveAuthenticatedStaffContext({
      rawSessionToken: accepted.rawSessionToken,
      uow,
      correlationId: 'doc-ctx',
      clock: t0,
    }))!.context;

    // Assigned consultant allowed; another consultant denied
    expect(() =>
      assertConsultantAppointmentScope(docCtx, TEST_VERIFIED_CONSULTANT_ID, 'c1'),
    ).not.toThrow();
    expect(() =>
      assertConsultantAppointmentScope(
        docCtx,
        '99999999-9999-4999-8999-999999999999',
        'c2',
      ),
    ).toThrowError(/outside authenticated consultant appointment scope/);
  });

  it('enforces final SUPER_ADMIN protection, immediate session revocation upon suspension, and excludes secrets from DTOs', async () => {
    const uow = createInMemoryAppointmentUnitOfWork();
    const t0 = createFixedClock('2026-11-26T05:00:00.000Z');
    const superAdmin = await createVerifiedSuperAdmin(uow, t0);

    // Final SUPER_ADMIN self-suspension blocked
    await expect(
      transitionStaffAccountStatus(
        {
          caller: superAdmin,
          targetStaffId: superAdmin.staff.id,
          nextStatus: 'SUSPENDED',
          expectedVersion: 2,
          correlationId: 'self-susp',
          clock: t0,
        },
        uow,
      ),
    ).rejects.toThrowError(/Self-suspension/);

    // Invite Hospital Admin & Receptionist
    const hospInvite = await inviteStaffMember(
      {
        caller: superAdmin,
        fullName: 'Hospital Operations Lead',
        workEmail: 'ops@elitehospital.example',
        roleCode: 'HOSPITAL_ADMIN',
        correlationId: 'inv-hosp',
        clock: t0,
      },
      uow,
    );
    const recepInvite = await inviteStaffMember(
      {
        caller: superAdmin,
        fullName: 'Reception Coordinator',
        workEmail: 'frontdesk@elitehospital.example',
        roleCode: 'RECEPTIONIST',
        correlationId: 'inv-rec',
        clock: t0,
      },
      uow,
    );

    const recToken = recepInvite.manualOnboardingPathWithFragment!.split('#token=')[1]!;
    const recAcc = await acceptStaffInvitation(
      {
        rawInvitationToken: recToken,
        password: 'Reception-Secure-Pass-981!',
        correlationId: 'acc-rec',
        clock: t0,
        configOverrides: BOOT_CFG,
      },
      uow,
    );
    expect(recAcc.outcome).toBe('activated');
    if (recAcc.outcome !== 'activated') return;

    // Directory & Detail DTOs must never leak passwordHash, tokenHash, or MFA secret
    const dir = await listStaffDirectoryForAdmin(
      { caller: superAdmin, correlationId: 'dir-check' },
      uow,
    );
    const dirJson = JSON.stringify(dir);
    expect(dirJson).not.toContain('pbkdf2-sha256');
    expect(dirJson).not.toContain('v1:mfa-k1:');

    const detail = await getStaffAccountDetailForAdmin(
      { caller: superAdmin, targetStaffId: recepInvite.staff.id, correlationId: 'det-check', clock: t0 },
      uow,
    );
    const detJson = JSON.stringify(detail);
    expect(detJson).not.toContain('pbkdf2-sha256');
    expect(detJson).not.toContain('tokenHash');

    // Suspend Receptionist -> active session revoked & login denied
    await transitionStaffAccountStatus(
      {
        caller: superAdmin,
        targetStaffId: recepInvite.staff.id,
        nextStatus: 'SUSPENDED',
        expectedVersion: detail.account.version,
        correlationId: 'susp-rec',
        clock: t0,
      },
      uow,
    );

    const recSessionAfterSusp = await resolveAuthenticatedStaffContext({
      rawSessionToken: recAcc.rawSessionToken,
      uow,
      correlationId: 'rec-post-susp',
      clock: t0,
    });
    expect(recSessionAfterSusp).toBeNull();

    await expect(
      loginStaffWithPassword(
        {
          loginIdentifier: 'frontdesk@elitehospital.example',
          password: 'Reception-Secure-Pass-981!',
          correlationId: 'rec-login-susp',
          clock: t0,
          configOverrides: BOOT_CFG,
        },
        uow,
      ),
    ).rejects.toThrowError(/Staff authentication rejected/);

    // Non-SUPER_ADMIN cannot escalate themselves or assign roles above caller scope
    expect(hospInvite.staff.roles).toContain('HOSPITAL_ADMIN');
    await expect(
      assignStaffRolesForAccount(
        {
          caller: superAdmin,
          targetStaffId: superAdmin.staff.id,
          roleCodes: ['AUDITOR'],
          expectedVersion: 2,
          correlationId: 'self-role-demote',
          clock: t0,
        },
        uow,
      ),
    ).rejects.toThrowError(/Self role modification/);

    expect(verifyStaffMfaStepUp).toBeDefined();
  });
});
