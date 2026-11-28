import type { AdminPermissionCode } from './rbac';
import type { Locale } from '@/types/i18n';

export const STAFF_ACCOUNT_STATUSES = [
  'INVITED',
  'ACTIVE',
  'SUSPENDED',
  'DISABLED',
  'ARCHIVED',
] as const;

export type StaffAccountStatus = (typeof STAFF_ACCOUNT_STATUSES)[number];

export type StaffAssuranceLevel = 'AAL1' | 'AAL2';

export type StaffInvitationDeliveryChannel = 'manual_internal' | 'email';

export type StaffTokenDeliveryState =
  | 'PENDING_MANUAL_HANDOFF'
  | 'DISPATCHED'
  | 'FAILED'
  | 'PROVIDER_UNAVAILABLE';

export interface StaffAccountEntity {
  readonly id: string;
  readonly fullName: string;
  readonly normalizedLoginIdentifier: string;
  readonly workEmail: string;
  readonly workPhoneE164: string | null;
  readonly accountStatus: StaffAccountStatus;
  readonly mfaRequired: boolean;
  readonly mfaEnrolled: boolean;
  readonly linkedConsultantId: string | null;
  readonly preferredLocale: Locale;
  readonly lastLoginAt: Date | null;
  readonly passwordChangedAt: Date | null;
  readonly invitedAt: Date | null;
  readonly activatedAt: Date | null;
  readonly suspendedAt: Date | null;
  readonly disabledAt: Date | null;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface StaffCredentialEntity {
  readonly id: string;
  readonly staffId: string;
  readonly passwordHash: string;
  readonly hashAlgorithm: string;
  readonly hashParams: Readonly<Record<string, unknown>>;
  readonly passwordChangedAt: Date;
  readonly mustChangeOnNextLogin: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface RoleEntity {
  readonly id: string;
  readonly code: string;
  readonly nameEn: string;
  readonly nameTe: string;
  readonly descriptionEn: string;
  readonly descriptionTe: string;
  readonly isSystemRole: boolean;
  readonly isApprovedForUse: boolean;
  readonly mfaRequired: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface PermissionEntity {
  readonly id: string;
  readonly code: AdminPermissionCode;
  readonly moduleGroup: string;
  readonly descriptionEn: string;
  readonly descriptionTe: string;
  readonly requiresClinicalAuthority: boolean;
  readonly requiresLegalAuthority: boolean;
  readonly createdAt: Date;
}

export interface StaffRoleAssignmentEntity {
  readonly id: string;
  readonly staffId: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly assignedByStaffId: string | null;
  readonly assignedAt: Date;
  readonly revokedAt: Date | null;
}

export interface StaffSessionEntity {
  readonly id: string;
  readonly staffId: string;
  readonly tokenHash: string;
  readonly assuranceLevel: StaffAssuranceLevel;
  readonly mfaVerified: boolean;
  readonly mfaVerifiedAt: Date | null;
  readonly createdAt: Date;
  readonly lastActivityAt: Date;
  readonly lastAuthenticatedAt: Date;
  readonly idleExpiresAt: Date;
  readonly absoluteExpiresAt: Date;
  readonly revokedAt: Date | null;
  readonly revokedReason: string | null;
  readonly createdByIpHash: string | null;
}

export interface StaffInvitationEntity {
  readonly id: string;
  readonly staffId: string;
  readonly tokenHash: string;
  readonly invitedEmail: string;
  readonly intendedRoleCode: string;
  readonly invitedByStaffId: string | null;
  readonly deliveryChannel: StaffInvitationDeliveryChannel;
  readonly deliveryState: StaffTokenDeliveryState;
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
  readonly version: number;
}

export interface PasswordResetTokenEntity {
  readonly id: string;
  readonly staffId: string;
  readonly tokenHash: string;
  readonly deliveryChannel: StaffInvitationDeliveryChannel;
  readonly requestedByStaffId: string | null;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

export interface StaffMfaCredentialEntity {
  readonly id: string;
  readonly staffId: string;
  readonly method: 'totp';
  readonly encryptedSecretEnvelope: string;
  readonly keyVersion: string;
  readonly isVerifiedAndActive: boolean;
  readonly lastVerifiedCounter: number | null;
  readonly enrolledAt: Date;
  readonly verifiedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly version: number;
}

export interface StaffMfaRecoveryCodeEntity {
  readonly id: string;
  readonly staffId: string;
  readonly codeHash: string;
  readonly generationBatchId: string;
  readonly consumedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

export type AuthAttemptType =
  | 'password_login'
  | 'totp_verify'
  | 'recovery_code'
  | 'invitation_accept'
  | 'password_reset'
  | 'bootstrap';

export type AuthAttemptOutcome =
  | 'success'
  | 'failure'
  | 'locked_out'
  | 'mfa_pending';

export interface AuthenticationAttemptEntity {
  readonly id: string;
  readonly normalizedIdentifierHash: string;
  readonly staffId: string | null;
  readonly attemptType: AuthAttemptType;
  readonly outcome: AuthAttemptOutcome;
  readonly failureReasonCode: string | null;
  readonly ipHash: string | null;
  readonly correlationId: string;
  readonly createdAt: Date;
}

export interface SystemBootstrapLockEntity {
  readonly bootstrapKey: string;
  readonly completedByStaffId: string;
  readonly correlationId: string;
  readonly completedAt: Date;
}

/**
 * Authoritative server-resolved staff authentication & authorization context.
 * Never trusted from client headers or cookies without DB session revalidation.
 */
export interface AuthenticatedStaffContext {
  readonly sessionId: string;
  readonly staff: {
    readonly id: string;
    readonly fullName: string;
    readonly normalizedLoginIdentifier: string;
    readonly workEmail: string;
    readonly workPhoneE164: string | null;
    readonly accountStatus: StaffAccountStatus;
    readonly mfaRequired: boolean;
    readonly mfaEnrolled: boolean;
    readonly linkedConsultantId: string | null;
    readonly preferredLocale: Locale;
    readonly lastLoginAtIso: string | null;
    readonly passwordChangedAtIso: string | null;
  };
  readonly roles: ReadonlyArray<string>;
  readonly permissions: ReadonlyArray<AdminPermissionCode>;
  readonly session: {
    readonly assuranceLevel: StaffAssuranceLevel;
    readonly mfaVerified: boolean;
    readonly createdAtIso: string;
    readonly lastActivityAtIso: string;
    readonly lastAuthenticatedAtIso: string;
    readonly idleExpiresAtIso: string;
    readonly absoluteExpiresAtIso: string;
  };
}

/** Sanitised DTO safe for admin UI & API responses; excludes all password hashes, secrets, and raw tokens. */
export interface StaffDirectoryItemDTO {
  readonly id: string;
  readonly fullName: string;
  readonly workEmail: string;
  readonly workPhoneE164: string | null;
  readonly accountStatus: StaffAccountStatus;
  readonly roles: ReadonlyArray<string>;
  readonly mfaRequired: boolean;
  readonly mfaEnrolled: boolean;
  readonly linkedConsultantId: string | null;
  readonly preferredLocale: Locale;
  readonly lastLoginAtIso: string | null;
  readonly createdAtIso: string;
  readonly version: number;
}

export interface SanitizedStaffSessionSummaryDTO {
  readonly sessionId: string;
  readonly isCurrentSession: boolean;
  readonly assuranceLevel: StaffAssuranceLevel;
  readonly mfaVerified: boolean;
  readonly createdAtIso: string;
  readonly lastActivityAtIso: string;
  readonly idleExpiresAtIso: string;
  readonly absoluteExpiresAtIso: string;
}

export type DashboardMetricAvailability<T> =
  | { readonly state: 'available'; readonly value: T }
  | { readonly state: 'permission_restricted' }
  | { readonly state: 'unavailable' }
  | { readonly state: 'module_not_operational' };

export interface AdminDashboardSummaryDTO {
  readonly hospitalCurrentDateIso: string;
  readonly schedulingTimezone: 'Asia/Kolkata';
  readonly metrics: {
    readonly awaitingReviewAppointments: DashboardMetricAvailability<number>;
    readonly confirmedAppointmentsToday: DashboardMetricAvailability<number>;
    readonly pendingRescheduleRequests: DashboardMetricAvailability<number>;
    readonly pendingCancellationRequests: DashboardMetricAvailability<number>;
    readonly openEnquiries: DashboardMetricAvailability<number>;
    readonly activeVerifiedConsultants: DashboardMetricAvailability<number>;
  };
  readonly serviceAvailability: {
    readonly databaseConnected: boolean;
    readonly appointmentRequestsEnabled: boolean;
    readonly onlineConsultationEnabled: boolean;
    readonly patientVerificationOperational: boolean;
    readonly emailProviderConfigured: boolean;
  };
  readonly recentAuditActivity: ReadonlyArray<{
    readonly id: string;
    readonly action: string;
    readonly resourceType: string;
    readonly outcome: 'success' | 'denied' | 'error';
    readonly correlationId: string;
    readonly createdAtIso: string;
  }>;
}
