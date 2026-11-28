import {
  ADMIN_PERMISSION_DEFINITIONS,
  type AdminPermissionCode,
  SYSTEM_ROLE_DEFINITIONS,
} from '@/domain/admin/rbac';
import type {
  AuthenticationAttemptEntity,
  PasswordResetTokenEntity,
  PermissionEntity,
  RoleEntity,
  StaffAccountEntity,
  StaffCredentialEntity,
  StaffInvitationEntity,
  StaffMfaCredentialEntity,
  StaffMfaRecoveryCodeEntity,
  StaffRoleAssignmentEntity,
  StaffSessionEntity,
  SystemBootstrapLockEntity,
} from '@/domain/admin/types';
import type {
  AppointmentAllocationEntity,
  AppointmentEntity,
  ConsultantEntity,
  EnquiryEntity,
  HospitalSettingsRecord,
  PatientChangeRequestEntity,
  SpecialityEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import type {
  AdminOperationalQueryRepository,
  AuthenticationAttemptRepository,
  PasswordResetTokenRepository,
  RoleRepository,
  StaffAccountRepository,
  StaffCredentialRepository,
  StaffInvitationRepository,
  StaffMfaRepository,
  StaffSessionRepository,
  SystemBootstrapLockRepository,
} from '@/repositories/admin-interfaces';

export interface InMemoryAdminDbState {
  staffAccounts: StaffAccountEntity[];
  staffCredentials: StaffCredentialEntity[];
  roles: RoleEntity[];
  permissions: PermissionEntity[];
  rolePermissions: Array<{ readonly roleId: string; readonly permissionCode: AdminPermissionCode }>;
  staffRoles: StaffRoleAssignmentEntity[];
  staffSessions: StaffSessionEntity[];
  staffInvitations: StaffInvitationEntity[];
  passwordResetTokens: PasswordResetTokenEntity[];
  staffMfaCredentials: StaffMfaCredentialEntity[];
  staffMfaRecoveryCodes: StaffMfaRecoveryCodeEntity[];
  authenticationAttempts: AuthenticationAttemptEntity[];
  systemBootstrapLocks: SystemBootstrapLockEntity[];
}

export function createDefaultInMemoryAdminState(): InMemoryAdminDbState {
  const now = new Date('2026-11-25T00:00:00.000Z');

  const roles: RoleEntity[] = SYSTEM_ROLE_DEFINITIONS.map((def, i) => ({
    id: `aaaaaaaa-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    code: def.code,
    nameEn: def.name.en,
    nameTe: def.name.te,
    descriptionEn: def.description.en,
    descriptionTe: def.description.te,
    isSystemRole: true,
    isApprovedForUse: true,
    mfaRequired: def.mfaRequired,
    createdAt: now,
    updatedAt: now,
    version: 1,
  }));

  const permissions: PermissionEntity[] = ADMIN_PERMISSION_DEFINITIONS.map((def, i) => ({
    id: `bbbbbbbb-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    code: def.code,
    moduleGroup: def.group,
    descriptionEn: def.description.en,
    descriptionTe: def.description.te,
    requiresClinicalAuthority: def.requiresClinicalAuthority,
    requiresLegalAuthority: def.requiresLegalAuthority,
    createdAt: now,
  }));

  const rolePermissions: Array<{
    readonly roleId: string;
    readonly permissionCode: AdminPermissionCode;
  }> = [];

  for (const def of SYSTEM_ROLE_DEFINITIONS) {
    const roleEntity = roles.find((r) => r.code === def.code);
    if (!roleEntity) continue;
    for (const permCode of def.permissions) {
      rolePermissions.push({ roleId: roleEntity.id, permissionCode: permCode });
    }
  }

  return {
    staffAccounts: [],
    staffCredentials: [],
    roles,
    permissions,
    rolePermissions,
    staffRoles: [],
    staffSessions: [],
    staffInvitations: [],
    passwordResetTokens: [],
    staffMfaCredentials: [],
    staffMfaRecoveryCodes: [],
    authenticationAttempts: [],
    systemBootstrapLocks: [],
  };
}

export interface SharedOperationalSlice {
  settings: HospitalSettingsRecord;
  specialities: SpecialityEntity[];
  consultants: ConsultantEntity[];
  appointments: AppointmentEntity[];
  allocations: AppointmentAllocationEntity[];
  changeRequests: PatientChangeRequestEntity[];
  enquiries: EnquiryEntity[];
}

export function buildInMemoryAdminRepositories(params: {
  readonly adminState: InMemoryAdminDbState;
  readonly opsState: SharedOperationalSlice;
  readonly nextUuid: () => string;
}): {
  readonly staffAccounts: StaffAccountRepository;
  readonly staffCredentials: StaffCredentialRepository;
  readonly roles: RoleRepository;
  readonly staffSessions: StaffSessionRepository;
  readonly staffInvitations: StaffInvitationRepository;
  readonly passwordResetTokens: PasswordResetTokenRepository;
  readonly staffMfa: StaffMfaRepository;
  readonly authenticationAttempts: AuthenticationAttemptRepository;
  readonly systemBootstrapLocks: SystemBootstrapLockRepository;
  readonly adminQueries: AdminOperationalQueryRepository;
} {
  const { adminState, opsState, nextUuid } = params;

  return {
    staffAccounts: {
      async findById(id) {
        return adminState.staffAccounts.find((a) => a.id === id) ?? null;
      },
      async findByNormalizedIdentifier(identifier) {
        return (
          adminState.staffAccounts.find(
            (a) => a.normalizedLoginIdentifier === identifier,
          ) ?? null
        );
      },
      async findByWorkEmail(email) {
        const lower = email.trim().toLowerCase();
        return (
          adminState.staffAccounts.find((a) => a.workEmail.toLowerCase() === lower) ??
          null
        );
      },
      async listDirectory(queryParams) {
        let filtered = [...adminState.staffAccounts];
        if (queryParams.status) {
          filtered = filtered.filter((a) => a.accountStatus === queryParams.status);
        }
        if (queryParams.search?.trim()) {
          const term = queryParams.search.trim().toLowerCase();
          filtered = filtered.filter(
            (a) =>
              a.fullName.toLowerCase().includes(term) ||
              a.workEmail.toLowerCase().includes(term),
          );
        }
        if (queryParams.roleCode?.trim()) {
          const targetRoleCode = queryParams.roleCode.trim().toUpperCase();
          filtered = filtered.filter((a) =>
            adminState.staffRoles.some(
              (sr) =>
                sr.staffId === a.id &&
                sr.revokedAt === null &&
                sr.roleCode === targetRoleCode,
            ),
          );
        }

        const totalCount = filtered.length;
        const paged = filtered.slice(
          queryParams.pagination.offset,
          queryParams.pagination.offset + queryParams.pagination.limit,
        );

        return {
          items: paged.map((account) => ({
            account,
            roles: adminState.staffRoles
              .filter((sr) => sr.staffId === account.id && sr.revokedAt === null)
              .map((sr) => sr.roleCode),
          })),
          totalCount,
        };
      },
      async create(input) {
        if (
          adminState.staffAccounts.some(
            (a) =>
              a.normalizedLoginIdentifier === input.normalizedLoginIdentifier ||
              a.workEmail === input.workEmail,
          )
        ) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Duplicate staff login identifier or work email.',
          });
        }
        const now = new Date();
        const created: StaffAccountEntity = {
          id: nextUuid(),
          fullName: input.fullName,
          normalizedLoginIdentifier: input.normalizedLoginIdentifier,
          workEmail: input.workEmail,
          workPhoneE164: input.workPhoneE164,
          accountStatus: input.accountStatus,
          mfaRequired: input.mfaRequired,
          mfaEnrolled: false,
          linkedConsultantId: input.linkedConsultantId,
          preferredLocale: input.preferredLocale,
          lastLoginAt: null,
          passwordChangedAt: null,
          invitedAt: input.invitedAt,
          activatedAt: input.activatedAt,
          suspendedAt: null,
          disabledAt: null,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
          version: 1,
        };
        adminState.staffAccounts.push(created);
        return created;
      },
      async updateWithOptimisticLock(input) {
        const idx = adminState.staffAccounts.findIndex(
          (a) => a.id === input.staffId && a.version === input.expectedVersion,
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Staff optimistic lock conflict.',
          });
        }
        const curr = adminState.staffAccounts[idx]!;
        const updated: StaffAccountEntity = {
          ...curr,
          fullName: input.fullName ?? curr.fullName,
          workPhoneE164:
            input.workPhoneE164 !== undefined ? input.workPhoneE164 : curr.workPhoneE164,
          preferredLocale: input.preferredLocale ?? curr.preferredLocale,
          accountStatus: input.accountStatus ?? curr.accountStatus,
          mfaRequired:
            input.mfaRequired !== undefined ? input.mfaRequired : curr.mfaRequired,
          mfaEnrolled:
            input.mfaEnrolled !== undefined ? input.mfaEnrolled : curr.mfaEnrolled,
          linkedConsultantId:
            input.linkedConsultantId !== undefined
              ? input.linkedConsultantId
              : curr.linkedConsultantId,
          lastLoginAt:
            input.lastLoginAt !== undefined ? input.lastLoginAt : curr.lastLoginAt,
          passwordChangedAt:
            input.passwordChangedAt !== undefined
              ? input.passwordChangedAt
              : curr.passwordChangedAt,
          activatedAt:
            input.activatedAt !== undefined ? input.activatedAt : curr.activatedAt,
          suspendedAt:
            input.suspendedAt !== undefined ? input.suspendedAt : curr.suspendedAt,
          disabledAt:
            input.disabledAt !== undefined ? input.disabledAt : curr.disabledAt,
          archivedAt:
            input.archivedAt !== undefined ? input.archivedAt : curr.archivedAt,
          updatedAt: new Date(),
          version: curr.version + 1,
        };
        adminState.staffAccounts[idx] = updated;
        return updated;
      },
      async countActiveStaffByRole(roleCode) {
        const upper = roleCode.toUpperCase();
        return adminState.staffAccounts.filter(
          (a) =>
            a.accountStatus === 'ACTIVE' &&
            adminState.staffRoles.some(
              (sr) =>
                sr.staffId === a.id && sr.revokedAt === null && sr.roleCode === upper,
            ),
        ).length;
      },
    },

    staffCredentials: {
      async findByStaffId(staffId) {
        return (
          adminState.staffCredentials.find((c) => c.staffId === staffId) ?? null
        );
      },
      async upsertCredential(input) {
        const idx = adminState.staffCredentials.findIndex(
          (c) => c.staffId === input.staffId,
        );
        const now = new Date();
        if (idx === -1) {
          const created: StaffCredentialEntity = {
            id: nextUuid(),
            staffId: input.staffId,
            passwordHash: input.passwordHash,
            hashAlgorithm: input.hashAlgorithm,
            hashParams: input.hashParams,
            passwordChangedAt: input.passwordChangedAt,
            mustChangeOnNextLogin: input.mustChangeOnNextLogin ?? false,
            createdAt: now,
            updatedAt: now,
            version: 1,
          };
          adminState.staffCredentials.push(created);
          return created;
        }
        const curr = adminState.staffCredentials[idx]!;
        const updated: StaffCredentialEntity = {
          ...curr,
          passwordHash: input.passwordHash,
          hashAlgorithm: input.hashAlgorithm,
          hashParams: input.hashParams,
          passwordChangedAt: input.passwordChangedAt,
          mustChangeOnNextLogin: input.mustChangeOnNextLogin ?? false,
          updatedAt: now,
          version: curr.version + 1,
        };
        adminState.staffCredentials[idx] = updated;
        return updated;
      },
    },

    roles: {
      async findById(id) {
        return adminState.roles.find((r) => r.id === id) ?? null;
      },
      async findByCode(code) {
        return adminState.roles.find((r) => r.code === code.toUpperCase()) ?? null;
      },
      async listAllWithPermissions() {
        return adminState.roles.map((role) => ({
          role,
          permissions: adminState.rolePermissions
            .filter((rp) => rp.roleId === role.id)
            .map((rp) => rp.permissionCode),
          activeStaffCount: new Set(
            adminState.staffRoles
              .filter((sr) => sr.roleId === role.id && sr.revokedAt === null)
              .map((sr) => sr.staffId),
          ).size,
        }));
      },
      async listPermissionsCatalog() {
        return adminState.permissions;
      },
      async listRolesForStaff(staffId) {
        return adminState.staffRoles.filter(
          (sr) => sr.staffId === staffId && sr.revokedAt === null,
        );
      },
      async listEffectivePermissionCodesForStaff(staffId) {
        const activeAssignments = adminState.staffRoles.filter(
          (sr) => sr.staffId === staffId && sr.revokedAt === null,
        );
        const roleEntities = activeAssignments
          .map((sr) => adminState.roles.find((r) => r.id === sr.roleId))
          .filter((r): r is RoleEntity => Boolean(r && r.isApprovedForUse));

        const perms = new Set<AdminPermissionCode>();
        for (const r of roleEntities) {
          for (const rp of adminState.rolePermissions) {
            if (rp.roleId === r.id) perms.add(rp.permissionCode);
          }
        }

        return {
          roleCodes: roleEntities.map((r) => r.code),
          permissions: Array.from(perms),
          anyRoleRequiresMfa: roleEntities.some((r) => r.mfaRequired),
        };
      },
      async replaceStaffRoles(input) {
        const codes = Array.from(
          new Set(input.nextRoleCodes.map((c) => c.trim().toUpperCase())),
        );
        const targetRoles = codes
          .map((code) => adminState.roles.find((r) => r.code === code && r.isApprovedForUse))
          .filter((r): r is RoleEntity => Boolean(r));
        if (targetRoles.length !== codes.length || targetRoles.length === 0) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            internalMessage: 'Invalid or unapproved role assignment.',
          });
        }
        adminState.staffRoles = adminState.staffRoles.map((sr) =>
          sr.staffId === input.staffId && sr.revokedAt === null
            ? { ...sr, revokedAt: input.now }
            : sr,
        );
        const created: StaffRoleAssignmentEntity[] = targetRoles.map((role) => ({
          id: nextUuid(),
          staffId: input.staffId,
          roleId: role.id,
          roleCode: role.code,
          assignedByStaffId: input.assignedByStaffId,
          assignedAt: input.now,
          revokedAt: null,
        }));
        adminState.staffRoles.push(...created);
        return created;
      },
    },

    staffSessions: {
      async create(input) {
        const now = new Date();
        const created: StaffSessionEntity = {
          id: nextUuid(),
          staffId: input.staffId,
          tokenHash: input.tokenHash,
          assuranceLevel: input.assuranceLevel,
          mfaVerified: input.mfaVerified,
          mfaVerifiedAt: input.mfaVerifiedAt,
          createdAt: now,
          lastActivityAt: now,
          lastAuthenticatedAt: input.lastAuthenticatedAt,
          idleExpiresAt: input.idleExpiresAt,
          absoluteExpiresAt: input.absoluteExpiresAt,
          revokedAt: null,
          revokedReason: null,
          createdByIpHash: input.createdByIpHash,
        };
        adminState.staffSessions.push(created);
        return created;
      },
      async findValidByTokenHash(tokenHash, now) {
        return (
          adminState.staffSessions.find(
            (s) =>
              s.tokenHash === tokenHash &&
              s.revokedAt === null &&
              s.idleExpiresAt > now &&
              s.absoluteExpiresAt > now,
          ) ?? null
        );
      },
      async findById(sessionId) {
        return adminState.staffSessions.find((s) => s.id === sessionId) ?? null;
      },
      async listActiveForStaff(staffId, now) {
        return adminState.staffSessions
          .filter(
            (s) =>
              s.staffId === staffId &&
              s.revokedAt === null &&
              s.idleExpiresAt > now &&
              s.absoluteExpiresAt > now,
          )
          .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
      },
      async touchActivity(input) {
        adminState.staffSessions = adminState.staffSessions.map((s) =>
          s.id === input.sessionId && s.revokedAt === null
            ? {
                ...s,
                lastActivityAt: input.now,
                idleExpiresAt: input.nextIdleExpiresAt,
              }
            : s,
        );
      },
      async revokeById(input) {
        const idx = adminState.staffSessions.findIndex(
          (s) => s.id === input.sessionId && s.revokedAt === null,
        );
        if (idx === -1) return false;
        adminState.staffSessions[idx] = {
          ...adminState.staffSessions[idx]!,
          revokedAt: input.revokedAt,
          revokedReason: input.reason,
        };
        return true;
      },
      async revokeByTokenHash(input) {
        const idx = adminState.staffSessions.findIndex(
          (s) => s.tokenHash === input.tokenHash && s.revokedAt === null,
        );
        if (idx === -1) return false;
        adminState.staffSessions[idx] = {
          ...adminState.staffSessions[idx]!,
          revokedAt: input.revokedAt,
          revokedReason: input.reason,
        };
        return true;
      },
      async revokeAllForStaff(input) {
        let count = 0;
        adminState.staffSessions = adminState.staffSessions.map((s) => {
          if (
            s.staffId === input.staffId &&
            s.revokedAt === null &&
            s.id !== input.excludeSessionId
          ) {
            count += 1;
            return { ...s, revokedAt: input.revokedAt, revokedReason: input.reason };
          }
          return s;
        });
        return count;
      },
      async enforceMaxConcurrentSessions(input) {
        const active = adminState.staffSessions
          .filter(
            (s) =>
              s.staffId === input.staffId &&
              s.revokedAt === null &&
              s.idleExpiresAt > input.now &&
              s.absoluteExpiresAt > input.now,
          )
          .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());

        if (active.length <= input.maxActiveSessions) return;
        const revokeSet = new Set(
          active.slice(input.maxActiveSessions).map((s) => s.id),
        );
        adminState.staffSessions = adminState.staffSessions.map((s) =>
          revokeSet.has(s.id)
            ? {
                ...s,
                revokedAt: input.now,
                revokedReason: 'concurrent_session_limit_exceeded',
              }
            : s,
        );
      },
    },

    staffInvitations: {
      async create(input) {
        const created: StaffInvitationEntity = {
          id: nextUuid(),
          staffId: input.staffId,
          tokenHash: input.tokenHash,
          invitedEmail: input.invitedEmail,
          intendedRoleCode: input.intendedRoleCode,
          invitedByStaffId: input.invitedByStaffId,
          deliveryChannel: input.deliveryChannel,
          deliveryState: input.deliveryState,
          expiresAt: input.expiresAt,
          acceptedAt: null,
          revokedAt: null,
          createdAt: new Date(),
          version: 1,
        };
        adminState.staffInvitations.push(created);
        return created;
      },
      async findLatestForStaff(staffId) {
        const matches = adminState.staffInvitations.filter(
          (i) => i.staffId === staffId,
        );
        return matches[matches.length - 1] ?? null;
      },
      async findByTokenHash(tokenHash) {
        return (
          adminState.staffInvitations.find((i) => i.tokenHash === tokenHash) ?? null
        );
      },
      async consumeAtomicallyByTokenHash(input) {
        const idx = adminState.staffInvitations.findIndex(
          (i) =>
            i.tokenHash === input.tokenHash &&
            i.acceptedAt === null &&
            i.revokedAt === null &&
            i.expiresAt > input.acceptedAt,
        );
        if (idx === -1) return null;
        const curr = adminState.staffInvitations[idx]!;
        const updated: StaffInvitationEntity = {
          ...curr,
          acceptedAt: input.acceptedAt,
          version: curr.version + 1,
        };
        adminState.staffInvitations[idx] = updated;
        return updated;
      },
      async revokeActiveForStaff(staffId, revokedAt) {
        adminState.staffInvitations = adminState.staffInvitations.map((i) =>
          i.staffId === staffId && i.acceptedAt === null && i.revokedAt === null
            ? { ...i, revokedAt }
            : i,
        );
      },
    },

    passwordResetTokens: {
      async create(input) {
        const created: PasswordResetTokenEntity = {
          id: nextUuid(),
          staffId: input.staffId,
          tokenHash: input.tokenHash,
          deliveryChannel: input.deliveryChannel,
          requestedByStaffId: input.requestedByStaffId,
          expiresAt: input.expiresAt,
          consumedAt: null,
          revokedAt: null,
          createdAt: new Date(),
        };
        adminState.passwordResetTokens.push(created);
        return created;
      },
      async consumeAtomicallyByTokenHash(input) {
        const idx = adminState.passwordResetTokens.findIndex(
          (t) =>
            t.tokenHash === input.tokenHash &&
            t.consumedAt === null &&
            t.revokedAt === null &&
            t.expiresAt > input.now,
        );
        if (idx === -1) return null;
        const updated: PasswordResetTokenEntity = {
          ...adminState.passwordResetTokens[idx]!,
          consumedAt: input.now,
        };
        adminState.passwordResetTokens[idx] = updated;
        return updated;
      },
      async revokeActiveForStaff(staffId, revokedAt) {
        adminState.passwordResetTokens = adminState.passwordResetTokens.map((t) =>
          t.staffId === staffId && t.consumedAt === null && t.revokedAt === null
            ? { ...t, revokedAt }
            : t,
        );
      },
    },

    staffMfa: {
      async findByStaffId(staffId) {
        return (
          adminState.staffMfaCredentials.find((m) => m.staffId === staffId) ?? null
        );
      },
      async upsertPendingTotpSecret(input) {
        const idx = adminState.staffMfaCredentials.findIndex(
          (m) => m.staffId === input.staffId,
        );
        if (idx === -1) {
          const created: StaffMfaCredentialEntity = {
            id: nextUuid(),
            staffId: input.staffId,
            method: 'totp',
            encryptedSecretEnvelope: input.encryptedSecretEnvelope,
            keyVersion: input.keyVersion,
            isVerifiedAndActive: false,
            lastVerifiedCounter: null,
            enrolledAt: input.now,
            verifiedAt: null,
            revokedAt: null,
            version: 1,
          };
          adminState.staffMfaCredentials.push(created);
          return created;
        }
        const curr = adminState.staffMfaCredentials[idx]!;
        const updated: StaffMfaCredentialEntity = {
          ...curr,
          encryptedSecretEnvelope: input.encryptedSecretEnvelope,
          keyVersion: input.keyVersion,
          isVerifiedAndActive: false,
          lastVerifiedCounter: null,
          enrolledAt: input.now,
          verifiedAt: null,
          revokedAt: null,
          version: curr.version + 1,
        };
        adminState.staffMfaCredentials[idx] = updated;
        return updated;
      },
      async activateWithCounter(input) {
        const idx = adminState.staffMfaCredentials.findIndex(
          (m) =>
            m.staffId === input.staffId &&
            m.revokedAt === null &&
            (m.lastVerifiedCounter === null ||
              m.lastVerifiedCounter < input.matchedCounter),
        );
        if (idx === -1) return null;
        const curr = adminState.staffMfaCredentials[idx]!;
        const updated: StaffMfaCredentialEntity = {
          ...curr,
          isVerifiedAndActive: true,
          lastVerifiedCounter: input.matchedCounter,
          verifiedAt: input.verifiedAt,
          version: curr.version + 1,
        };
        adminState.staffMfaCredentials[idx] = updated;
        return updated;
      },
      async verifyAndAdvanceCounter(input) {
        const idx = adminState.staffMfaCredentials.findIndex(
          (m) =>
            m.staffId === input.staffId &&
            m.isVerifiedAndActive &&
            m.revokedAt === null &&
            (m.lastVerifiedCounter === null ||
              m.lastVerifiedCounter < input.matchedCounter),
        );
        if (idx === -1) return null;
        const curr = adminState.staffMfaCredentials[idx]!;
        const updated: StaffMfaCredentialEntity = {
          ...curr,
          lastVerifiedCounter: input.matchedCounter,
          version: curr.version + 1,
        };
        adminState.staffMfaCredentials[idx] = updated;
        return updated;
      },
      async revokeMfaForStaff(staffId, revokedAt) {
        const idx = adminState.staffMfaCredentials.findIndex(
          (m) => m.staffId === staffId && m.revokedAt === null,
        );
        adminState.staffMfaRecoveryCodes = adminState.staffMfaRecoveryCodes.map((c) =>
          c.staffId === staffId && c.consumedAt === null && c.revokedAt === null
            ? { ...c, revokedAt }
            : c,
        );
        if (idx === -1) return false;
        const curr = adminState.staffMfaCredentials[idx]!;
        adminState.staffMfaCredentials[idx] = {
          ...curr,
          isVerifiedAndActive: false,
          revokedAt,
          version: curr.version + 1,
        };
        return true;
      },
      async replaceRecoveryCodes(input) {
        adminState.staffMfaRecoveryCodes = adminState.staffMfaRecoveryCodes.map((c) =>
          c.staffId === input.staffId && c.consumedAt === null && c.revokedAt === null
            ? { ...c, revokedAt: input.now }
            : c,
        );
        const created: StaffMfaRecoveryCodeEntity[] = input.codeHashes.map((hash) => ({
          id: nextUuid(),
          staffId: input.staffId,
          codeHash: hash,
          generationBatchId: input.generationBatchId,
          consumedAt: null,
          revokedAt: null,
          createdAt: input.now,
        }));
        adminState.staffMfaRecoveryCodes.push(...created);
        return created;
      },
      async consumeRecoveryCodeAtomically(input) {
        const idx = adminState.staffMfaRecoveryCodes.findIndex(
          (c) =>
            c.staffId === input.staffId &&
            c.codeHash === input.codeHash &&
            c.consumedAt === null &&
            c.revokedAt === null,
        );
        if (idx === -1) return null;
        const updated: StaffMfaRecoveryCodeEntity = {
          ...adminState.staffMfaRecoveryCodes[idx]!,
          consumedAt: input.consumedAt,
        };
        adminState.staffMfaRecoveryCodes[idx] = updated;
        return updated;
      },
      async countRemainingRecoveryCodes(staffId) {
        return adminState.staffMfaRecoveryCodes.filter(
          (c) => c.staffId === staffId && c.consumedAt === null && c.revokedAt === null,
        ).length;
      },
    },

    authenticationAttempts: {
      async record(input) {
        const row: AuthenticationAttemptEntity = {
          id: nextUuid(),
          normalizedIdentifierHash: input.normalizedIdentifierHash,
          staffId: input.staffId,
          attemptType: input.attemptType,
          outcome: input.outcome,
          failureReasonCode: input.failureReasonCode,
          ipHash: input.ipHash,
          correlationId: input.correlationId,
          createdAt: new Date(),
        };
        adminState.authenticationAttempts.push(row);
        return row;
      },
      async countRecentFailuresForIdentifier(normalizedIdentifierHash, since) {
        return adminState.authenticationAttempts.filter(
          (a) =>
            a.normalizedIdentifierHash === normalizedIdentifierHash &&
            a.outcome === 'failure' &&
            a.createdAt >= since,
        ).length;
      },
    },

    systemBootstrapLocks: {
      async findByKey(bootstrapKey) {
        return (
          adminState.systemBootstrapLocks.find((l) => l.bootstrapKey === bootstrapKey) ??
          null
        );
      },
      async acquireOnce(input) {
        if (
          adminState.systemBootstrapLocks.some(
            (l) => l.bootstrapKey === input.bootstrapKey,
          )
        ) {
          return null;
        }
        const created: SystemBootstrapLockEntity = {
          bootstrapKey: input.bootstrapKey,
          completedByStaffId: input.completedByStaffId,
          correlationId: input.correlationId,
          completedAt: new Date(),
        };
        adminState.systemBootstrapLocks.push(created);
        return created;
      },
    },

    adminQueries: {
      async getDashboardMetrics(istDateIso) {
        const activeTodayApptIds = new Set(
          opsState.allocations
            .filter(
              (a) => a.allocationStatus === 'ACTIVE' && a.slotDate === istDateIso,
            )
            .map((a) => a.appointmentId),
        );
        return {
          awaitingReviewAppointments: opsState.appointments.filter(
            (a) => a.status === 'REQUESTED' || a.status === 'UNDER_REVIEW',
          ).length,
          confirmedAppointmentsToday: activeTodayApptIds.size,
          pendingRescheduleRequests: opsState.changeRequests.filter(
            (r) => r.status === 'PENDING' && r.requestType === 'RESCHEDULE_REQUEST',
          ).length,
          pendingCancellationRequests: opsState.changeRequests.filter(
            (r) => r.status === 'PENDING' && r.requestType === 'CANCELLATION_REQUEST',
          ).length,
          openEnquiries: opsState.enquiries.filter(
            (e) => e.status === 'RECEIVED' || e.status === 'UNDER_REVIEW',
          ).length,
          activeVerifiedConsultants: opsState.consultants.filter(
            (c) =>
              c.isActive &&
              c.verificationStatus === 'verified' &&
              c.publicationStatus === 'published',
          ).length,
        };
      },
      async updateHospitalSettings(input) {
        if (
          opsState.settings.hospitalKey !== input.hospitalKey ||
          opsState.settings.version !== input.expectedVersion
        ) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Settings optimistic lock conflict.',
          });
        }
        opsState.settings = {
          ...opsState.settings,
          appointmentRequestsEnabled:
            input.appointmentRequestsEnabled ?? opsState.settings.appointmentRequestsEnabled,
          onlineConsultationEnabled:
            input.onlineConsultationEnabled ?? opsState.settings.onlineConsultationEnabled,
          bookingWindowDays: input.bookingWindowDays ?? opsState.settings.bookingWindowDays,
          generalOpeningInfo: input.generalOpeningInfo ?? opsState.settings.generalOpeningInfo,
          generalOpdInfo: input.generalOpdInfo ?? opsState.settings.generalOpdInfo,
          updatedAt: new Date(),
          version: opsState.settings.version + 1,
        };
        return opsState.settings;
      },
      async searchAuthorisedAppointments(searchParams) {
        const q = searchParams.query.trim().toLowerCase();
        return opsState.appointments
          .filter(
            (a) =>
              a.referenceCode.toLowerCase().includes(q) &&
              (!searchParams.assignedConsultantIdFilter ||
                a.assignedConsultantId === searchParams.assignedConsultantIdFilter),
          )
          .slice(0, searchParams.limit)
          .map((a) => ({
            id: a.id,
            referenceCode: a.referenceCode,
            status: a.status,
            preferredDate: a.preferredDate,
            assignedConsultantId: a.assignedConsultantId,
          }));
      },
      async searchConsultants(searchParams) {
        const q = searchParams.query.trim().toLowerCase();
        return opsState.consultants
          .filter(
            (c) =>
              c.fullName.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
          )
          .slice(0, searchParams.limit)
          .map((c) => ({
            id: c.id,
            slug: c.slug,
            fullName: c.fullName,
            verificationStatus: c.verificationStatus,
            publicationStatus: c.publicationStatus,
          }));
      },
      async searchSpecialities(searchParams) {
        const q = searchParams.query.trim().toLowerCase();
        return opsState.specialities
          .filter(
            (s) => s.name.en.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q),
          )
          .slice(0, searchParams.limit)
          .map((s) => ({
            id: s.id,
            slug: s.slug,
            nameEn: s.name.en,
          }));
      },
      async searchEnquiries(searchParams) {
        const q = searchParams.query.trim().toLowerCase();
        return opsState.enquiries
          .filter((e) => e.referenceCode.toLowerCase().includes(q))
          .slice(0, searchParams.limit)
          .map((e) => ({
            id: e.id,
            referenceCode: e.referenceCode,
            category: e.category,
            status: e.status,
          }));
      },
    },
  };
}
