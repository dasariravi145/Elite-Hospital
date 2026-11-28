import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  authAttemptOutcomeEnum,
  authAttemptTypeEnum,
  localeEnum,
  staffAccountStatusEnum,
  staffAssuranceLevelEnum,
  staffInvitationDeliveryChannelEnum,
  staffMfaMethodEnum,
  staffTokenDeliveryStateEnum,
} from './enums';
import { consultants } from './hospital-content';

export const staffAccounts = pgTable(
  'staff_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    normalizedLoginIdentifier: varchar('normalized_login_identifier', { length: 160 })
      .notNull()
      .unique(),
    workEmail: varchar('work_email', { length: 160 }).notNull().unique(),
    workPhoneE164: varchar('work_phone_e164', { length: 20 }),
    accountStatus: staffAccountStatusEnum('account_status').notNull().default('INVITED'),
    mfaRequired: boolean('mfa_required').notNull().default(false),
    mfaEnrolled: boolean('mfa_enrolled').notNull().default(false),
    linkedConsultantId: uuid('linked_consultant_id').references(() => consultants.id, {
      onDelete: 'set null',
    }),
    preferredLocale: localeEnum('preferred_locale').notNull().default('en'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
    invitedAt: timestamp('invited_at', { withTimezone: true }),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    disabledAt: timestamp('disabled_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('staff_accounts_status_created_idx').on(table.accountStatus, table.createdAt),
    index('staff_accounts_consultant_idx').on(table.linkedConsultantId),
    check('staff_accounts_version_chk', sql`${table.version} >= 1`),
  ],
);

export const staffCredentials = pgTable(
  'staff_credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .unique()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    passwordHash: text('password_hash').notNull(),
    hashAlgorithm: varchar('hash_algorithm', { length: 40 }).notNull(),
    hashParams: jsonb('hash_params').$type<Record<string, unknown>>().notNull(),
    passwordChangedAt: timestamp('password_changed_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    mustChangeOnNextLogin: boolean('must_change_on_next_login').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [check('staff_credentials_version_chk', sql`${table.version} >= 1`)],
);

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 64 }).notNull().unique(),
    nameEn: varchar('name_en', { length: 120 }).notNull(),
    nameTe: varchar('name_te', { length: 160 }).notNull(),
    descriptionEn: text('description_en').notNull(),
    descriptionTe: text('description_te').notNull(),
    isSystemRole: boolean('is_system_role').notNull().default(true),
    isApprovedForUse: boolean('is_approved_for_use').notNull().default(true),
    mfaRequired: boolean('mfa_required').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [check('roles_version_chk', sql`${table.version} >= 1`)],
);

export const permissions = pgTable('permissions', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 80 }).notNull().unique(),
  moduleGroup: varchar('module_group', { length: 64 }).notNull(),
  descriptionEn: text('description_en').notNull(),
  descriptionTe: text('description_te').notNull(),
  requiresClinicalAuthority: boolean('requires_clinical_authority')
    .notNull()
    .default(false),
  requiresLegalAuthority: boolean('requires_legal_authority')
    .notNull()
    .default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: uuid('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
    grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
    grantedByStaffId: uuid('granted_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    uniqueIndex('role_permissions_role_perm_unique_idx').on(
      table.roleId,
      table.permissionId,
    ),
  ],
);

export const staffRoles = pgTable(
  'staff_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'restrict' }),
    assignedByStaffId: uuid('assigned_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('staff_roles_active_unique_idx')
      .on(table.staffId, table.roleId)
      .where(sql`${table.revokedAt} IS NULL`),
    index('staff_roles_staff_idx').on(table.staffId, table.revokedAt),
  ],
);

export const staffSessions = pgTable(
  'staff_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    assuranceLevel: staffAssuranceLevelEnum('assurance_level').notNull().default('AAL1'),
    mfaVerified: boolean('mfa_verified').notNull().default(false),
    mfaVerifiedAt: timestamp('mfa_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    lastActivityAt: timestamp('last_activity_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastAuthenticatedAt: timestamp('last_authenticated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    idleExpiresAt: timestamp('idle_expires_at', { withTimezone: true }).notNull(),
    absoluteExpiresAt: timestamp('absolute_expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedReason: varchar('revoked_reason', { length: 80 }),
    createdByIpHash: varchar('created_by_ip_hash', { length: 128 }),
  },
  (table) => [
    index('staff_sessions_staff_active_idx').on(
      table.staffId,
      table.revokedAt,
      table.absoluteExpiresAt,
    ),
    check(
      'staff_sessions_expiry_chk',
      sql`${table.absoluteExpiresAt} > ${table.createdAt}`,
    ),
  ],
);

export const staffInvitations = pgTable(
  'staff_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    invitedEmail: varchar('invited_email', { length: 160 }).notNull(),
    intendedRoleCode: varchar('intended_role_code', { length: 64 }).notNull(),
    invitedByStaffId: uuid('invited_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    deliveryChannel: staffInvitationDeliveryChannelEnum('delivery_channel')
      .notNull()
      .default('manual_internal'),
    deliveryState: staffTokenDeliveryStateEnum('delivery_state')
      .notNull()
      .default('PENDING_MANUAL_HANDOFF'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('staff_invitations_staff_idx').on(
      table.staffId,
      table.acceptedAt,
      table.revokedAt,
    ),
    check(
      'staff_invitations_expiry_chk',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
    check('staff_invitations_version_chk', sql`${table.version} >= 1`),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    deliveryChannel: staffInvitationDeliveryChannelEnum('delivery_channel')
      .notNull()
      .default('manual_internal'),
    requestedByStaffId: uuid('requested_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('password_reset_tokens_staff_idx').on(table.staffId, table.expiresAt),
    check(
      'password_reset_tokens_expiry_chk',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);

export const staffMfaCredentials = pgTable(
  'staff_mfa_credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .unique()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    method: staffMfaMethodEnum('method').notNull().default('totp'),
    encryptedSecretEnvelope: text('encrypted_secret_envelope').notNull(),
    keyVersion: varchar('key_version', { length: 40 }).notNull(),
    isVerifiedAndActive: boolean('is_verified_and_active').notNull().default(false),
    lastVerifiedCounter: bigint('last_verified_counter', { mode: 'number' }),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true }).defaultNow().notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    version: integer('version').notNull().default(1),
  },
  (table) => [check('staff_mfa_credentials_version_chk', sql`${table.version} >= 1`)],
);

export const staffMfaRecoveryCodes = pgTable(
  'staff_mfa_recovery_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'cascade' }),
    codeHash: varchar('code_hash', { length: 128 }).notNull(),
    generationBatchId: uuid('generation_batch_id').notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('staff_mfa_recovery_codes_hash_unique_idx').on(
      table.staffId,
      table.codeHash,
    ),
    index('staff_mfa_recovery_codes_active_idx').on(
      table.staffId,
      table.consumedAt,
      table.revokedAt,
    ),
  ],
);

export const authenticationAttempts = pgTable(
  'authentication_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    normalizedIdentifierHash: varchar('normalized_identifier_hash', {
      length: 128,
    }).notNull(),
    staffId: uuid('staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    attemptType: authAttemptTypeEnum('attempt_type').notNull(),
    outcome: authAttemptOutcomeEnum('outcome').notNull(),
    failureReasonCode: varchar('failure_reason_code', { length: 64 }),
    ipHash: varchar('ip_hash', { length: 128 }),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('auth_attempts_identifier_created_idx').on(
      table.normalizedIdentifierHash,
      table.createdAt,
    ),
    index('auth_attempts_staff_created_idx').on(table.staffId, table.createdAt),
  ],
);

/** Single-row transactional guard preventing repeated unauthorised initial admin bootstrap. */
export const systemBootstrapLocks = pgTable('system_bootstrap_locks', {
  bootstrapKey: varchar('bootstrap_key', { length: 64 }).primaryKey(),
  completedByStaffId: uuid('completed_by_staff_id')
    .notNull()
    .references(() => staffAccounts.id, { onDelete: 'restrict' }),
  correlationId: varchar('correlation_id', { length: 80 }).notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }).defaultNow().notNull(),
});
