import 'server-only';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import {
  authenticationAttempts,
  passwordResetTokens,
  permissions,
  rolePermissions,
  roles,
  staffAccounts,
  staffCredentials,
  staffInvitations,
  staffMfaCredentials,
  staffMfaRecoveryCodes,
  staffRoles,
  staffSessions,
  systemBootstrapLocks,
} from '@/database/schema';
import type { DrizzleQueryRunner } from './hospital-content-repositories';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import type {
  AuthAttemptOutcome,
  AuthAttemptType,
  AuthenticationAttemptEntity,
  PasswordResetTokenEntity,
  PermissionEntity,
  RoleEntity,
  StaffAccountEntity,
  StaffAccountStatus,
  StaffAssuranceLevel,
  StaffCredentialEntity,
  StaffInvitationDeliveryChannel,
  StaffInvitationEntity,
  StaffMfaCredentialEntity,
  StaffMfaRecoveryCodeEntity,
  StaffRoleAssignmentEntity,
  StaffSessionEntity,
  StaffTokenDeliveryState,
  SystemBootstrapLockEntity,
} from '@/domain/admin/types';
import { DomainError } from '@/domain/errors';
import type {
  AdminPaginationParams,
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
import type { Locale } from '@/types/i18n';

function clampLimit(limit: number): number {
  return Math.max(1, Math.min(Math.trunc(limit), 100));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

function mapStaffAccountRow(
  row: typeof staffAccounts.$inferSelect,
): StaffAccountEntity {
  return {
    id: row.id,
    fullName: row.fullName,
    normalizedLoginIdentifier: row.normalizedLoginIdentifier,
    workEmail: row.workEmail,
    workPhoneE164: row.workPhoneE164,
    accountStatus: row.accountStatus,
    mfaRequired: row.mfaRequired,
    mfaEnrolled: row.mfaEnrolled,
    linkedConsultantId: row.linkedConsultantId,
    preferredLocale: row.preferredLocale,
    lastLoginAt: row.lastLoginAt,
    passwordChangedAt: row.passwordChangedAt,
    invitedAt: row.invitedAt,
    activatedAt: row.activatedAt,
    suspendedAt: row.suspendedAt,
    disabledAt: row.disabledAt,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

export class DrizzleStaffAccountRepository implements StaffAccountRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async findById(id: string): Promise<StaffAccountEntity | null> {
    const rows = await this.db
      .select()
      .from(staffAccounts)
      .where(eq(staffAccounts.id, id))
      .limit(1);
    return rows[0] ? mapStaffAccountRow(rows[0]) : null;
  }

  async findByNormalizedIdentifier(
    identifier: string,
  ): Promise<StaffAccountEntity | null> {
    const rows = await this.db
      .select()
      .from(staffAccounts)
      .where(eq(staffAccounts.normalizedLoginIdentifier, identifier))
      .limit(1);
    return rows[0] ? mapStaffAccountRow(rows[0]) : null;
  }

  async findByWorkEmail(email: string): Promise<StaffAccountEntity | null> {
    const rows = await this.db
      .select()
      .from(staffAccounts)
      .where(eq(staffAccounts.workEmail, email.trim().toLowerCase()))
      .limit(1);
    return rows[0] ? mapStaffAccountRow(rows[0]) : null;
  }

  async listDirectory(params: {
    readonly search?: string;
    readonly status?: StaffAccountStatus;
    readonly roleCode?: string;
    readonly pagination: AdminPaginationParams;
  }) {
    const conditions = [];
    if (params.status) {
      conditions.push(eq(staffAccounts.accountStatus, params.status));
    }
    if (params.search?.trim()) {
      const pattern = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(staffAccounts.fullName, pattern),
          ilike(staffAccounts.workEmail, pattern),
        ),
      );
    }

    if (params.roleCode?.trim()) {
      const matchedRoleStaffRows = await this.db
        .select({ staffId: staffRoles.staffId })
        .from(staffRoles)
        .innerJoin(roles, eq(staffRoles.roleId, roles.id))
        .where(
          and(
            eq(roles.code, params.roleCode.trim().toUpperCase()),
            isNull(staffRoles.revokedAt),
          ),
        );
      const ids = matchedRoleStaffRows.map((r) => r.staffId);
      if (ids.length === 0) {
        return { items: [], totalCount: 0 };
      }
      conditions.push(inArray(staffAccounts.id, ids));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const countRows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(staffAccounts)
      .where(whereClause);

    const rows = await this.db
      .select()
      .from(staffAccounts)
      .where(whereClause)
      .orderBy(desc(staffAccounts.createdAt))
      .limit(clampLimit(params.pagination.limit))
      .offset(clampOffset(params.pagination.offset));

    const staffIds = rows.map((r) => r.id);
    const rolesByStaff = new Map<string, string[]>();

    if (staffIds.length > 0) {
      const roleRows = await this.db
        .select({
          staffId: staffRoles.staffId,
          roleCode: roles.code,
        })
        .from(staffRoles)
        .innerJoin(roles, eq(staffRoles.roleId, roles.id))
        .where(
          and(inArray(staffRoles.staffId, staffIds), isNull(staffRoles.revokedAt)),
        );

      for (const rr of roleRows) {
        const list = rolesByStaff.get(rr.staffId) ?? [];
        list.push(rr.roleCode);
        rolesByStaff.set(rr.staffId, list);
      }
    }

    return {
      items: rows.map((row) => ({
        account: mapStaffAccountRow(row),
        roles: rolesByStaff.get(row.id) ?? [],
      })),
      totalCount: countRows[0]?.count ?? 0,
    };
  }

  async create(input: {
    readonly fullName: string;
    readonly normalizedLoginIdentifier: string;
    readonly workEmail: string;
    readonly workPhoneE164: string | null;
    readonly accountStatus: StaffAccountStatus;
    readonly mfaRequired: boolean;
    readonly linkedConsultantId: string | null;
    readonly preferredLocale: Locale;
    readonly invitedAt: Date | null;
    readonly activatedAt: Date | null;
  }): Promise<StaffAccountEntity> {
    const rows = await this.db
      .insert(staffAccounts)
      .values({
        fullName: input.fullName,
        normalizedLoginIdentifier: input.normalizedLoginIdentifier,
        workEmail: input.workEmail,
        workPhoneE164: input.workPhoneE164,
        accountStatus: input.accountStatus,
        mfaRequired: input.mfaRequired,
        linkedConsultantId: input.linkedConsultantId,
        preferredLocale: input.preferredLocale,
        invitedAt: input.invitedAt,
        activatedAt: input.activatedAt,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to persist staff account record.',
      });
    }
    return mapStaffAccountRow(row);
  }

  async updateWithOptimisticLock(input: {
    readonly staffId: string;
    readonly expectedVersion: number;
    readonly fullName?: string;
    readonly workPhoneE164?: string | null;
    readonly preferredLocale?: Locale;
    readonly accountStatus?: StaffAccountStatus;
    readonly mfaRequired?: boolean;
    readonly mfaEnrolled?: boolean;
    readonly linkedConsultantId?: string | null;
    readonly lastLoginAt?: Date | null;
    readonly passwordChangedAt?: Date | null;
    readonly activatedAt?: Date | null;
    readonly suspendedAt?: Date | null;
    readonly disabledAt?: Date | null;
    readonly archivedAt?: Date | null;
  }): Promise<StaffAccountEntity> {
    const updates: Partial<typeof staffAccounts.$inferInsert> = {
      updatedAt: new Date(),
      version: input.expectedVersion + 1,
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.workPhoneE164 !== undefined
        ? { workPhoneE164: input.workPhoneE164 }
        : {}),
      ...(input.preferredLocale !== undefined
        ? { preferredLocale: input.preferredLocale }
        : {}),
      ...(input.accountStatus !== undefined
        ? { accountStatus: input.accountStatus }
        : {}),
      ...(input.mfaRequired !== undefined ? { mfaRequired: input.mfaRequired } : {}),
      ...(input.mfaEnrolled !== undefined ? { mfaEnrolled: input.mfaEnrolled } : {}),
      ...(input.linkedConsultantId !== undefined
        ? { linkedConsultantId: input.linkedConsultantId }
        : {}),
      ...(input.lastLoginAt !== undefined ? { lastLoginAt: input.lastLoginAt } : {}),
      ...(input.passwordChangedAt !== undefined
        ? { passwordChangedAt: input.passwordChangedAt }
        : {}),
      ...(input.activatedAt !== undefined ? { activatedAt: input.activatedAt } : {}),
      ...(input.suspendedAt !== undefined ? { suspendedAt: input.suspendedAt } : {}),
      ...(input.disabledAt !== undefined ? { disabledAt: input.disabledAt } : {}),
      ...(input.archivedAt !== undefined ? { archivedAt: input.archivedAt } : {}),
    };

    const rows = await this.db
      .update(staffAccounts)
      .set(updates)
      .where(
        and(
          eq(staffAccounts.id, input.staffId),
          eq(staffAccounts.version, input.expectedVersion),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Optimistic lock conflict updating staff account ${input.staffId}.`,
      });
    }
    return mapStaffAccountRow(row);
  }

  async countActiveStaffByRole(roleCode: string): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(distinct ${staffAccounts.id})::int` })
      .from(staffAccounts)
      .innerJoin(staffRoles, eq(staffRoles.staffId, staffAccounts.id))
      .innerJoin(roles, eq(staffRoles.roleId, roles.id))
      .where(
        and(
          eq(staffAccounts.accountStatus, 'ACTIVE'),
          eq(roles.code, roleCode.toUpperCase()),
          isNull(staffRoles.revokedAt),
        ),
      );
    return rows[0]?.count ?? 0;
  }
}

export class DrizzleStaffCredentialRepository implements StaffCredentialRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof staffCredentials.$inferSelect): StaffCredentialEntity {
    return {
      id: row.id,
      staffId: row.staffId,
      passwordHash: row.passwordHash,
      hashAlgorithm: row.hashAlgorithm,
      hashParams: row.hashParams,
      passwordChangedAt: row.passwordChangedAt,
      mustChangeOnNextLogin: row.mustChangeOnNextLogin,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findByStaffId(staffId: string): Promise<StaffCredentialEntity | null> {
    const rows = await this.db
      .select()
      .from(staffCredentials)
      .where(eq(staffCredentials.staffId, staffId))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async upsertCredential(input: {
    readonly staffId: string;
    readonly passwordHash: string;
    readonly hashAlgorithm: string;
    readonly hashParams: Readonly<Record<string, unknown>>;
    readonly passwordChangedAt: Date;
    readonly mustChangeOnNextLogin?: boolean;
  }): Promise<StaffCredentialEntity> {
    const existing = await this.findByStaffId(input.staffId);
    const now = new Date();
    const rows = await this.db
      .insert(staffCredentials)
      .values({
        staffId: input.staffId,
        passwordHash: input.passwordHash,
        hashAlgorithm: input.hashAlgorithm,
        hashParams: { ...input.hashParams },
        passwordChangedAt: input.passwordChangedAt,
        mustChangeOnNextLogin: input.mustChangeOnNextLogin ?? false,
        updatedAt: now,
        version: (existing?.version ?? 0) + 1,
      })
      .onConflictDoUpdate({
        target: staffCredentials.staffId,
        set: {
          passwordHash: input.passwordHash,
          hashAlgorithm: input.hashAlgorithm,
          hashParams: { ...input.hashParams },
          passwordChangedAt: input.passwordChangedAt,
          mustChangeOnNextLogin: input.mustChangeOnNextLogin ?? false,
          updatedAt: now,
          version: (existing?.version ?? 1) + 1,
        },
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to persist staff password credential.',
      });
    }
    return this.mapRow(row);
  }
}

export class DrizzleRoleRepository implements RoleRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRole(row: typeof roles.$inferSelect): RoleEntity {
    return {
      id: row.id,
      code: row.code,
      nameEn: row.nameEn,
      nameTe: row.nameTe,
      descriptionEn: row.descriptionEn,
      descriptionTe: row.descriptionTe,
      isSystemRole: row.isSystemRole,
      isApprovedForUse: row.isApprovedForUse,
      mfaRequired: row.mfaRequired,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findById(id: string): Promise<RoleEntity | null> {
    const rows = await this.db.select().from(roles).where(eq(roles.id, id)).limit(1);
    return rows[0] ? this.mapRole(rows[0]) : null;
  }

  async findByCode(code: string): Promise<RoleEntity | null> {
    const rows = await this.db
      .select()
      .from(roles)
      .where(eq(roles.code, code.trim().toUpperCase()))
      .limit(1);
    return rows[0] ? this.mapRole(rows[0]) : null;
  }

  async listAllWithPermissions() {
    const roleRows = await this.db.select().from(roles).orderBy(asc(roles.code));
    const permMappings = await this.db
      .select({
        roleId: rolePermissions.roleId,
        permCode: permissions.code,
      })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id));

    const staffCounts = await this.db
      .select({
        roleId: staffRoles.roleId,
        count: sql<number>`count(distinct ${staffRoles.staffId})::int`,
      })
      .from(staffRoles)
      .where(isNull(staffRoles.revokedAt))
      .groupBy(staffRoles.roleId);

    const permMap = new Map<string, AdminPermissionCode[]>();
    for (const m of permMappings) {
      const list = permMap.get(m.roleId) ?? [];
      list.push(m.permCode as AdminPermissionCode);
      permMap.set(m.roleId, list);
    }

    const countMap = new Map<string, number>();
    for (const c of staffCounts) {
      countMap.set(c.roleId, c.count);
    }

    return roleRows.map((r) => ({
      role: this.mapRole(r),
      permissions: permMap.get(r.id) ?? [],
      activeStaffCount: countMap.get(r.id) ?? 0,
    }));
  }

  async listPermissionsCatalog(): Promise<ReadonlyArray<PermissionEntity>> {
    const rows = await this.db
      .select()
      .from(permissions)
      .orderBy(asc(permissions.moduleGroup), asc(permissions.code));
    return rows.map((row) => ({
      id: row.id,
      code: row.code as AdminPermissionCode,
      moduleGroup: row.moduleGroup,
      descriptionEn: row.descriptionEn,
      descriptionTe: row.descriptionTe,
      requiresClinicalAuthority: row.requiresClinicalAuthority,
      requiresLegalAuthority: row.requiresLegalAuthority,
      createdAt: row.createdAt,
    }));
  }

  async listRolesForStaff(
    staffId: string,
  ): Promise<ReadonlyArray<StaffRoleAssignmentEntity>> {
    const rows = await this.db
      .select({
        id: staffRoles.id,
        staffId: staffRoles.staffId,
        roleId: staffRoles.roleId,
        roleCode: roles.code,
        assignedByStaffId: staffRoles.assignedByStaffId,
        assignedAt: staffRoles.assignedAt,
        revokedAt: staffRoles.revokedAt,
      })
      .from(staffRoles)
      .innerJoin(roles, eq(staffRoles.roleId, roles.id))
      .where(and(eq(staffRoles.staffId, staffId), isNull(staffRoles.revokedAt)));
    return rows;
  }

  async listEffectivePermissionCodesForStaff(staffId: string) {
    const assigned = await this.db
      .select({
        roleId: roles.id,
        roleCode: roles.code,
        mfaRequired: roles.mfaRequired,
        isApprovedForUse: roles.isApprovedForUse,
      })
      .from(staffRoles)
      .innerJoin(roles, eq(staffRoles.roleId, roles.id))
      .where(
        and(
          eq(staffRoles.staffId, staffId),
          isNull(staffRoles.revokedAt),
          eq(roles.isApprovedForUse, true),
        ),
      );

    if (assigned.length === 0) {
      return {
        roleCodes: [],
        permissions: [],
        anyRoleRequiresMfa: false,
      };
    }

    const roleIds = assigned.map((a) => a.roleId);
    const permRows = await this.db
      .select({ code: permissions.code })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds));

    return {
      roleCodes: assigned.map((a) => a.roleCode),
      permissions: Array.from(
        new Set(permRows.map((p) => p.code as AdminPermissionCode)),
      ),
      anyRoleRequiresMfa: assigned.some((a) => a.mfaRequired),
    };
  }

  async replaceStaffRoles(input: {
    readonly staffId: string;
    readonly nextRoleCodes: ReadonlyArray<string>;
    readonly assignedByStaffId: string | null;
    readonly now: Date;
  }): Promise<ReadonlyArray<StaffRoleAssignmentEntity>> {
    const normalizedCodes = Array.from(
      new Set(input.nextRoleCodes.map((c) => c.trim().toUpperCase()).filter(Boolean)),
    );
    if (normalizedCodes.length === 0) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        internalMessage: 'Staff member must retain at least one approved role.',
      });
    }

    const roleRows = await this.db
      .select()
      .from(roles)
      .where(
        and(inArray(roles.code, normalizedCodes), eq(roles.isApprovedForUse, true)),
      );

    if (roleRows.length !== normalizedCodes.length) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        internalMessage: 'One or more specified staff roles are missing or unapproved.',
      });
    }

    await this.db
      .update(staffRoles)
      .set({ revokedAt: input.now })
      .where(and(eq(staffRoles.staffId, input.staffId), isNull(staffRoles.revokedAt)));

    const inserted = await this.db
      .insert(staffRoles)
      .values(
        roleRows.map((r) => ({
          staffId: input.staffId,
          roleId: r.id,
          assignedByStaffId: input.assignedByStaffId,
          assignedAt: input.now,
        })),
      )
      .returning();

    const codeByRoleId = new Map(roleRows.map((r) => [r.id, r.code]));
    return inserted.map((row) => ({
      id: row.id,
      staffId: row.staffId,
      roleId: row.roleId,
      roleCode: codeByRoleId.get(row.roleId) ?? '',
      assignedByStaffId: row.assignedByStaffId,
      assignedAt: row.assignedAt,
      revokedAt: row.revokedAt,
    }));
  }
}

export class DrizzleStaffSessionRepository implements StaffSessionRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof staffSessions.$inferSelect): StaffSessionEntity {
    return {
      id: row.id,
      staffId: row.staffId,
      tokenHash: row.tokenHash,
      assuranceLevel: row.assuranceLevel,
      mfaVerified: row.mfaVerified,
      mfaVerifiedAt: row.mfaVerifiedAt,
      createdAt: row.createdAt,
      lastActivityAt: row.lastActivityAt,
      lastAuthenticatedAt: row.lastAuthenticatedAt,
      idleExpiresAt: row.idleExpiresAt,
      absoluteExpiresAt: row.absoluteExpiresAt,
      revokedAt: row.revokedAt,
      revokedReason: row.revokedReason,
      createdByIpHash: row.createdByIpHash,
    };
  }

  async create(input: {
    readonly staffId: string;
    readonly tokenHash: string;
    readonly assuranceLevel: StaffAssuranceLevel;
    readonly mfaVerified: boolean;
    readonly mfaVerifiedAt: Date | null;
    readonly lastAuthenticatedAt: Date;
    readonly idleExpiresAt: Date;
    readonly absoluteExpiresAt: Date;
    readonly createdByIpHash: string | null;
  }): Promise<StaffSessionEntity> {
    const rows = await this.db
      .insert(staffSessions)
      .values({
        staffId: input.staffId,
        tokenHash: input.tokenHash,
        assuranceLevel: input.assuranceLevel,
        mfaVerified: input.mfaVerified,
        mfaVerifiedAt: input.mfaVerifiedAt,
        lastAuthenticatedAt: input.lastAuthenticatedAt,
        idleExpiresAt: input.idleExpiresAt,
        absoluteExpiresAt: input.absoluteExpiresAt,
        createdByIpHash: input.createdByIpHash,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to persist staff authentication session.',
      });
    }
    return this.mapRow(row);
  }

  async findValidByTokenHash(
    tokenHash: string,
    now: Date,
  ): Promise<StaffSessionEntity | null> {
    const rows = await this.db
      .select()
      .from(staffSessions)
      .where(
        and(
          eq(staffSessions.tokenHash, tokenHash),
          isNull(staffSessions.revokedAt),
          gt(staffSessions.idleExpiresAt, now),
          gt(staffSessions.absoluteExpiresAt, now),
        ),
      )
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findById(sessionId: string): Promise<StaffSessionEntity | null> {
    const rows = await this.db
      .select()
      .from(staffSessions)
      .where(eq(staffSessions.id, sessionId))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async listActiveForStaff(
    staffId: string,
    now: Date,
  ): Promise<ReadonlyArray<StaffSessionEntity>> {
    const rows = await this.db
      .select()
      .from(staffSessions)
      .where(
        and(
          eq(staffSessions.staffId, staffId),
          isNull(staffSessions.revokedAt),
          gt(staffSessions.idleExpiresAt, now),
          gt(staffSessions.absoluteExpiresAt, now),
        ),
      )
      .orderBy(desc(staffSessions.lastActivityAt))
      .limit(50);
    return rows.map((r) => this.mapRow(r));
  }

  async touchActivity(input: {
    readonly sessionId: string;
    readonly now: Date;
    readonly nextIdleExpiresAt: Date;
  }): Promise<void> {
    await this.db
      .update(staffSessions)
      .set({
        lastActivityAt: input.now,
        idleExpiresAt: input.nextIdleExpiresAt,
      })
      .where(
        and(eq(staffSessions.id, input.sessionId), isNull(staffSessions.revokedAt)),
      );
  }

  async revokeById(input: {
    readonly sessionId: string;
    readonly revokedAt: Date;
    readonly reason: string;
  }): Promise<boolean> {
    const rows = await this.db
      .update(staffSessions)
      .set({ revokedAt: input.revokedAt, revokedReason: input.reason })
      .where(
        and(eq(staffSessions.id, input.sessionId), isNull(staffSessions.revokedAt)),
      )
      .returning({ id: staffSessions.id });
    return rows.length > 0;
  }

  async revokeByTokenHash(input: {
    readonly tokenHash: string;
    readonly revokedAt: Date;
    readonly reason: string;
  }): Promise<boolean> {
    const rows = await this.db
      .update(staffSessions)
      .set({ revokedAt: input.revokedAt, revokedReason: input.reason })
      .where(
        and(eq(staffSessions.tokenHash, input.tokenHash), isNull(staffSessions.revokedAt)),
      )
      .returning({ id: staffSessions.id });
    return rows.length > 0;
  }

  async revokeAllForStaff(input: {
    readonly staffId: string;
    readonly excludeSessionId?: string;
    readonly revokedAt: Date;
    readonly reason: string;
  }): Promise<number> {
    const conditions = [
      eq(staffSessions.staffId, input.staffId),
      isNull(staffSessions.revokedAt),
    ];
    if (input.excludeSessionId) {
      conditions.push(sql`${staffSessions.id} <> ${input.excludeSessionId}`);
    }
    const rows = await this.db
      .update(staffSessions)
      .set({ revokedAt: input.revokedAt, revokedReason: input.reason })
      .where(and(...conditions))
      .returning({ id: staffSessions.id });
    return rows.length;
  }

  async enforceMaxConcurrentSessions(input: {
    readonly staffId: string;
    readonly maxActiveSessions: number;
    readonly now: Date;
  }): Promise<void> {
    const active = await this.listActiveForStaff(input.staffId, input.now);
    if (active.length <= input.maxActiveSessions) {
      return;
    }
    const oldestToRevoke = active
      .slice(input.maxActiveSessions)
      .map((session) => session.id);
    if (oldestToRevoke.length > 0) {
      await this.db
        .update(staffSessions)
        .set({
          revokedAt: input.now,
          revokedReason: 'concurrent_session_limit_exceeded',
        })
        .where(
          and(
            inArray(staffSessions.id, oldestToRevoke),
            isNull(staffSessions.revokedAt),
          ),
        );
    }
  }
}

export class DrizzleStaffInvitationRepository implements StaffInvitationRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof staffInvitations.$inferSelect): StaffInvitationEntity {
    return {
      id: row.id,
      staffId: row.staffId,
      tokenHash: row.tokenHash,
      invitedEmail: row.invitedEmail,
      intendedRoleCode: row.intendedRoleCode,
      invitedByStaffId: row.invitedByStaffId,
      deliveryChannel: row.deliveryChannel,
      deliveryState: row.deliveryState,
      expiresAt: row.expiresAt,
      acceptedAt: row.acceptedAt,
      revokedAt: row.revokedAt,
      createdAt: row.createdAt,
      version: row.version,
    };
  }

  async create(input: {
    readonly staffId: string;
    readonly tokenHash: string;
    readonly invitedEmail: string;
    readonly intendedRoleCode: string;
    readonly invitedByStaffId: string | null;
    readonly deliveryChannel: StaffInvitationDeliveryChannel;
    readonly deliveryState: StaffTokenDeliveryState;
    readonly expiresAt: Date;
  }): Promise<StaffInvitationEntity> {
    const rows = await this.db
      .insert(staffInvitations)
      .values({
        staffId: input.staffId,
        tokenHash: input.tokenHash,
        invitedEmail: input.invitedEmail,
        intendedRoleCode: input.intendedRoleCode,
        invitedByStaffId: input.invitedByStaffId,
        deliveryChannel: input.deliveryChannel,
        deliveryState: input.deliveryState,
        expiresAt: input.expiresAt,
      })
      .returning();
    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create staff invitation.',
      });
    }
    return this.mapRow(row);
  }

  async findLatestForStaff(staffId: string): Promise<StaffInvitationEntity | null> {
    const rows = await this.db
      .select()
      .from(staffInvitations)
      .where(eq(staffInvitations.staffId, staffId))
      .orderBy(desc(staffInvitations.createdAt))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByTokenHash(tokenHash: string): Promise<StaffInvitationEntity | null> {
    const rows = await this.db
      .select()
      .from(staffInvitations)
      .where(eq(staffInvitations.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async consumeAtomicallyByTokenHash(input: {
    readonly tokenHash: string;
    readonly acceptedAt: Date;
  }): Promise<StaffInvitationEntity | null> {
    const rows = await this.db
      .update(staffInvitations)
      .set({
        acceptedAt: input.acceptedAt,
        version: sql`${staffInvitations.version} + 1`,
      })
      .where(
        and(
          eq(staffInvitations.tokenHash, input.tokenHash),
          isNull(staffInvitations.acceptedAt),
          isNull(staffInvitations.revokedAt),
          gt(staffInvitations.expiresAt, input.acceptedAt),
        ),
      )
      .returning();
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async revokeActiveForStaff(staffId: string, revokedAt: Date): Promise<void> {
    await this.db
      .update(staffInvitations)
      .set({ revokedAt })
      .where(
        and(
          eq(staffInvitations.staffId, staffId),
          isNull(staffInvitations.acceptedAt),
          isNull(staffInvitations.revokedAt),
        ),
      );
  }
}

export class DrizzlePasswordResetTokenRepository
  implements PasswordResetTokenRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof passwordResetTokens.$inferSelect): PasswordResetTokenEntity {
    return {
      id: row.id,
      staffId: row.staffId,
      tokenHash: row.tokenHash,
      deliveryChannel: row.deliveryChannel,
      requestedByStaffId: row.requestedByStaffId,
      expiresAt: row.expiresAt,
      consumedAt: row.consumedAt,
      revokedAt: row.revokedAt,
      createdAt: row.createdAt,
    };
  }

  async create(input: {
    readonly staffId: string;
    readonly tokenHash: string;
    readonly deliveryChannel: StaffInvitationDeliveryChannel;
    readonly requestedByStaffId: string | null;
    readonly expiresAt: Date;
  }): Promise<PasswordResetTokenEntity> {
    const rows = await this.db
      .insert(passwordResetTokens)
      .values({
        staffId: input.staffId,
        tokenHash: input.tokenHash,
        deliveryChannel: input.deliveryChannel,
        requestedByStaffId: input.requestedByStaffId,
        expiresAt: input.expiresAt,
      })
      .returning();
    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create password reset token.',
      });
    }
    return this.mapRow(row);
  }

  async consumeAtomicallyByTokenHash(input: {
    readonly tokenHash: string;
    readonly now: Date;
  }): Promise<PasswordResetTokenEntity | null> {
    const rows = await this.db
      .update(passwordResetTokens)
      .set({ consumedAt: input.now })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, input.tokenHash),
          isNull(passwordResetTokens.consumedAt),
          isNull(passwordResetTokens.revokedAt),
          gt(passwordResetTokens.expiresAt, input.now),
        ),
      )
      .returning();
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async revokeActiveForStaff(staffId: string, revokedAt: Date): Promise<void> {
    await this.db
      .update(passwordResetTokens)
      .set({ revokedAt })
      .where(
        and(
          eq(passwordResetTokens.staffId, staffId),
          isNull(passwordResetTokens.consumedAt),
          isNull(passwordResetTokens.revokedAt),
        ),
      );
  }
}

export class DrizzleStaffMfaRepository implements StaffMfaRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapMfa(row: typeof staffMfaCredentials.$inferSelect): StaffMfaCredentialEntity {
    return {
      id: row.id,
      staffId: row.staffId,
      method: row.method,
      encryptedSecretEnvelope: row.encryptedSecretEnvelope,
      keyVersion: row.keyVersion,
      isVerifiedAndActive: row.isVerifiedAndActive,
      lastVerifiedCounter: row.lastVerifiedCounter,
      enrolledAt: row.enrolledAt,
      verifiedAt: row.verifiedAt,
      revokedAt: row.revokedAt,
      version: row.version,
    };
  }

  async findByStaffId(staffId: string): Promise<StaffMfaCredentialEntity | null> {
    const rows = await this.db
      .select()
      .from(staffMfaCredentials)
      .where(eq(staffMfaCredentials.staffId, staffId))
      .limit(1);
    return rows[0] ? this.mapMfa(rows[0]) : null;
  }

  async upsertPendingTotpSecret(input: {
    readonly staffId: string;
    readonly encryptedSecretEnvelope: string;
    readonly keyVersion: string;
    readonly now: Date;
  }): Promise<StaffMfaCredentialEntity> {
    const existing = await this.findByStaffId(input.staffId);
    const rows = await this.db
      .insert(staffMfaCredentials)
      .values({
        staffId: input.staffId,
        method: 'totp',
        encryptedSecretEnvelope: input.encryptedSecretEnvelope,
        keyVersion: input.keyVersion,
        isVerifiedAndActive: false,
        lastVerifiedCounter: null,
        enrolledAt: input.now,
        verifiedAt: null,
        revokedAt: null,
        version: (existing?.version ?? 0) + 1,
      })
      .onConflictDoUpdate({
        target: staffMfaCredentials.staffId,
        set: {
          encryptedSecretEnvelope: input.encryptedSecretEnvelope,
          keyVersion: input.keyVersion,
          isVerifiedAndActive: false,
          lastVerifiedCounter: null,
          enrolledAt: input.now,
          verifiedAt: null,
          revokedAt: null,
          version: (existing?.version ?? 1) + 1,
        },
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to store pending encrypted TOTP secret.',
      });
    }
    return this.mapMfa(row);
  }

  async activateWithCounter(input: {
    readonly staffId: string;
    readonly matchedCounter: number;
    readonly verifiedAt: Date;
  }): Promise<StaffMfaCredentialEntity | null> {
    const rows = await this.db
      .update(staffMfaCredentials)
      .set({
        isVerifiedAndActive: true,
        lastVerifiedCounter: input.matchedCounter,
        verifiedAt: input.verifiedAt,
        revokedAt: null,
        version: sql`${staffMfaCredentials.version} + 1`,
      })
      .where(
        and(
          eq(staffMfaCredentials.staffId, input.staffId),
          isNull(staffMfaCredentials.revokedAt),
          or(
            isNull(staffMfaCredentials.lastVerifiedCounter),
            lt(staffMfaCredentials.lastVerifiedCounter, input.matchedCounter),
          ),
        ),
      )
      .returning();
    return rows[0] ? this.mapMfa(rows[0]) : null;
  }

  async verifyAndAdvanceCounter(input: {
    readonly staffId: string;
    readonly matchedCounter: number;
  }): Promise<StaffMfaCredentialEntity | null> {
    const rows = await this.db
      .update(staffMfaCredentials)
      .set({
        lastVerifiedCounter: input.matchedCounter,
        version: sql`${staffMfaCredentials.version} + 1`,
      })
      .where(
        and(
          eq(staffMfaCredentials.staffId, input.staffId),
          eq(staffMfaCredentials.isVerifiedAndActive, true),
          isNull(staffMfaCredentials.revokedAt),
          or(
            isNull(staffMfaCredentials.lastVerifiedCounter),
            lt(staffMfaCredentials.lastVerifiedCounter, input.matchedCounter),
          ),
        ),
      )
      .returning();
    return rows[0] ? this.mapMfa(rows[0]) : null;
  }

  async revokeMfaForStaff(staffId: string, revokedAt: Date): Promise<boolean> {
    const rows = await this.db
      .update(staffMfaCredentials)
      .set({
        isVerifiedAndActive: false,
        revokedAt,
        version: sql`${staffMfaCredentials.version} + 1`,
      })
      .where(
        and(
          eq(staffMfaCredentials.staffId, staffId),
          isNull(staffMfaCredentials.revokedAt),
        ),
      )
      .returning({ id: staffMfaCredentials.id });

    await this.db
      .update(staffMfaRecoveryCodes)
      .set({ revokedAt })
      .where(
        and(
          eq(staffMfaRecoveryCodes.staffId, staffId),
          isNull(staffMfaRecoveryCodes.consumedAt),
          isNull(staffMfaRecoveryCodes.revokedAt),
        ),
      );

    return rows.length > 0;
  }

  async replaceRecoveryCodes(input: {
    readonly staffId: string;
    readonly codeHashes: ReadonlyArray<string>;
    readonly generationBatchId: string;
    readonly now: Date;
  }): Promise<ReadonlyArray<StaffMfaRecoveryCodeEntity>> {
    await this.db
      .update(staffMfaRecoveryCodes)
      .set({ revokedAt: input.now })
      .where(
        and(
          eq(staffMfaRecoveryCodes.staffId, input.staffId),
          isNull(staffMfaRecoveryCodes.consumedAt),
          isNull(staffMfaRecoveryCodes.revokedAt),
        ),
      );

    if (input.codeHashes.length === 0) {
      return [];
    }

    const inserted = await this.db
      .insert(staffMfaRecoveryCodes)
      .values(
        input.codeHashes.map((codeHash) => ({
          staffId: input.staffId,
          codeHash,
          generationBatchId: input.generationBatchId,
          createdAt: input.now,
        })),
      )
      .returning();

    return inserted.map((r) => ({
      id: r.id,
      staffId: r.staffId,
      codeHash: r.codeHash,
      generationBatchId: r.generationBatchId,
      consumedAt: r.consumedAt,
      revokedAt: r.revokedAt,
      createdAt: r.createdAt,
    }));
  }

  async consumeRecoveryCodeAtomically(input: {
    readonly staffId: string;
    readonly codeHash: string;
    readonly consumedAt: Date;
  }): Promise<StaffMfaRecoveryCodeEntity | null> {
    const rows = await this.db
      .update(staffMfaRecoveryCodes)
      .set({ consumedAt: input.consumedAt })
      .where(
        and(
          eq(staffMfaRecoveryCodes.staffId, input.staffId),
          eq(staffMfaRecoveryCodes.codeHash, input.codeHash),
          isNull(staffMfaRecoveryCodes.consumedAt),
          isNull(staffMfaRecoveryCodes.revokedAt),
        ),
      )
      .returning();
    const r = rows[0];
    return r
      ? {
          id: r.id,
          staffId: r.staffId,
          codeHash: r.codeHash,
          generationBatchId: r.generationBatchId,
          consumedAt: r.consumedAt,
          revokedAt: r.revokedAt,
          createdAt: r.createdAt,
        }
      : null;
  }

  async countRemainingRecoveryCodes(staffId: string): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(staffMfaRecoveryCodes)
      .where(
        and(
          eq(staffMfaRecoveryCodes.staffId, staffId),
          isNull(staffMfaRecoveryCodes.consumedAt),
          isNull(staffMfaRecoveryCodes.revokedAt),
        ),
      );
    return rows[0]?.count ?? 0;
  }
}

export class DrizzleAuthenticationAttemptRepository
  implements AuthenticationAttemptRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async record(input: {
    readonly normalizedIdentifierHash: string;
    readonly staffId: string | null;
    readonly attemptType: AuthAttemptType;
    readonly outcome: AuthAttemptOutcome;
    readonly failureReasonCode: string | null;
    readonly ipHash: string | null;
    readonly correlationId: string;
  }): Promise<AuthenticationAttemptEntity> {
    const rows = await this.db
      .insert(authenticationAttempts)
      .values({
        normalizedIdentifierHash: input.normalizedIdentifierHash,
        staffId: input.staffId,
        attemptType: input.attemptType,
        outcome: input.outcome,
        failureReasonCode: input.failureReasonCode,
        ipHash: input.ipHash,
        correlationId: input.correlationId,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to record authentication attempt.',
      });
    }

    return {
      id: row.id,
      normalizedIdentifierHash: row.normalizedIdentifierHash,
      staffId: row.staffId,
      attemptType: row.attemptType,
      outcome: row.outcome,
      failureReasonCode: row.failureReasonCode,
      ipHash: row.ipHash,
      correlationId: row.correlationId,
      createdAt: row.createdAt,
    };
  }

  async countRecentFailuresForIdentifier(
    normalizedIdentifierHash: string,
    since: Date,
  ): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(authenticationAttempts)
      .where(
        and(
          eq(authenticationAttempts.normalizedIdentifierHash, normalizedIdentifierHash),
          eq(authenticationAttempts.outcome, 'failure'),
          gte(authenticationAttempts.createdAt, since),
        ),
      );
    return rows[0]?.count ?? 0;
  }
}

export class DrizzleSystemBootstrapLockRepository
  implements SystemBootstrapLockRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async findByKey(bootstrapKey: string): Promise<SystemBootstrapLockEntity | null> {
    const rows = await this.db
      .select()
      .from(systemBootstrapLocks)
      .where(eq(systemBootstrapLocks.bootstrapKey, bootstrapKey))
      .limit(1);
    const row = rows[0];
    return row
      ? {
          bootstrapKey: row.bootstrapKey,
          completedByStaffId: row.completedByStaffId,
          correlationId: row.correlationId,
          completedAt: row.completedAt,
        }
      : null;
  }

  async acquireOnce(input: {
    readonly bootstrapKey: string;
    readonly completedByStaffId: string;
    readonly correlationId: string;
  }): Promise<SystemBootstrapLockEntity | null> {
    const rows = await this.db
      .insert(systemBootstrapLocks)
      .values({
        bootstrapKey: input.bootstrapKey,
        completedByStaffId: input.completedByStaffId,
        correlationId: input.correlationId,
      })
      .onConflictDoNothing({ target: systemBootstrapLocks.bootstrapKey })
      .returning();

    const row = rows[0];
    return row
      ? {
          bootstrapKey: row.bootstrapKey,
          completedByStaffId: row.completedByStaffId,
          correlationId: row.correlationId,
          completedAt: row.completedAt,
        }
      : null;
  }
}
