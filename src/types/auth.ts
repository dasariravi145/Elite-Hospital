import type { AdminPermissionCode, SystemRoleCode } from '@/domain/admin/rbac';
import type { StaffAccountStatus, StaffAssuranceLevel } from '@/domain/admin/types';

export const STAFF_ROLES = [
  'super_admin',
  'hospital_admin',
  'reception_staff',
  'content_editor',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type Permission =
  | 'appointments:read'
  | 'appointments:manage'
  | 'schedules:manage'
  | 'content:edit'
  | 'content:verify'
  | 'media:manage'
  | 'knowledge:sync'
  | 'audit:read'
  | 'staff:manage';

export type AnyStaffRole = StaffRole | SystemRoleCode;
export type AnyStaffPermission = Permission | AdminPermissionCode;

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: AnyStaffRole;
  roles?: ReadonlyArray<string>;
  permissions?: ReadonlyArray<AdminPermissionCode>;
  accountStatus?: StaffAccountStatus;
  linkedConsultantId?: string | null;
  mfaRequired?: boolean;
  mfaEnrolled?: boolean;
  isActive: boolean;
}

export interface AuthSession {
  user: AuthUser;
  expiresAt: string;
  idleExpiresAt?: string;
  assuranceLevel?: StaffAssuranceLevel;
  mfaVerified?: boolean;
  lastAuthenticatedAt?: string;
  sessionId: string;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorRole: StaffRole | SystemRoleCode | 'public_anonymous' | 'system';
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: 'success' | 'denied' | 'error';
  redactedMetadata: Record<string, string | number | boolean | null>;
  ipHash: string | null;
  createdAt: string;
}
