import {
  type AdminPermissionCode,
  type SystemRoleCode,
  resolveEffectivePermissionsFromRoleCodes,
} from '@/domain/admin/rbac';
import type { AnyStaffRole, Permission, StaffRole } from '@/types/auth';

export const ROLE_PERMISSIONS: Record<StaffRole, ReadonlyArray<Permission>> = {
  super_admin: [
    'appointments:read',
    'appointments:manage',
    'schedules:manage',
    'content:edit',
    'content:verify',
    'media:manage',
    'knowledge:sync',
    'audit:read',
    'staff:manage',
  ],
  hospital_admin: [
    'appointments:read',
    'appointments:manage',
    'schedules:manage',
    'content:edit',
    'content:verify',
    'media:manage',
    'knowledge:sync',
    'audit:read',
  ],
  reception_staff: ['appointments:read', 'appointments:manage', 'schedules:manage'],
  content_editor: ['content:edit', 'media:manage'],
};

const LEGACY_TO_SYSTEM_ROLE: Record<StaffRole, SystemRoleCode> = {
  super_admin: 'SUPER_ADMIN',
  hospital_admin: 'HOSPITAL_ADMIN',
  reception_staff: 'RECEPTIONIST',
  content_editor: 'CONTENT_MANAGER',
};

const LEGACY_PERMISSION_MAP: Record<Permission, AdminPermissionCode> = {
  'appointments:read': 'appointments.read',
  'appointments:manage': 'appointments.confirm',
  'schedules:manage': 'schedules.manage',
  'content:edit': 'content.update',
  'content:verify': 'content.publish',
  'media:manage': 'content.update',
  'knowledge:sync': 'ai_assistant.manage',
  'audit:read': 'audit.read',
  'staff:manage': 'staff.invite',
};

export function toSystemRoleCode(role: AnyStaffRole): SystemRoleCode {
  if (role in LEGACY_TO_SYSTEM_ROLE) {
    return LEGACY_TO_SYSTEM_ROLE[role as StaffRole];
  }
  return role as SystemRoleCode;
}

export function roleHasPermission(
  role: AnyStaffRole,
  permission: Permission | AdminPermissionCode,
): boolean {
  if (role in ROLE_PERMISSIONS && permission in LEGACY_PERMISSION_MAP) {
    return ROLE_PERMISSIONS[role as StaffRole].includes(permission as Permission);
  }
  const canonicalRole = toSystemRoleCode(role);
  const canonicalPerm: AdminPermissionCode =
    permission in LEGACY_PERMISSION_MAP
      ? LEGACY_PERMISSION_MAP[permission as Permission]
      : (permission as AdminPermissionCode);

  return resolveEffectivePermissionsFromRoleCodes([canonicalRole]).includes(canonicalPerm);
}
