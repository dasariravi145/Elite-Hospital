import 'server-only';
import { redirect } from 'next/navigation';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { getAuthenticatedAdminContextFromServer } from '@/server/auth/session';
import { hasStaffPermission } from '@/services/admin/staff-authorisation-service';

export type AdminPageAccessResult =
  | {
      readonly status: 'authorized';
      readonly context: AuthenticatedStaffContext;
    }
  | {
      readonly status: 'forbidden';
      readonly context: AuthenticatedStaffContext;
    }
  | {
      readonly status: 'database_unavailable';
    };

/**
 * Enforces server-side authentication and RBAC on every App Router administration page.
 * Redirects unauthenticated visitors to `/admin/login`; renders inline Access Denied when an
 * authenticated staff account lacks required module permissions (never masking permission denials
 * behind login redirects).
 */
export async function requireAdminPageAccess(options?: {
  readonly requiredAnyPermissions?: ReadonlyArray<AdminPermissionCode>;
}): Promise<AdminPageAccessResult> {
  const { context, databaseConfigured, mfaPendingCookiePresent } =
    await getAuthenticatedAdminContextFromServer();

  if (!databaseConfigured) {
    return { status: 'database_unavailable' };
  }

  if (!context) {
    redirect(mfaPendingCookiePresent ? '/admin/login?step=mfa' : '/admin/login');
  }

  const required = options?.requiredAnyPermissions ?? [];
  if (
    required.length > 0 &&
    !required.some((perm) => hasStaffPermission(context, perm))
  ) {
    return { status: 'forbidden', context };
  }

  return { status: 'authorized', context };
}
