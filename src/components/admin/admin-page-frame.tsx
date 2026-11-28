import type { ReactNode } from 'react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type { AdminPageAccessResult } from '@/server/auth/admin-page-guard';
import { AdminAccessDenied } from './admin-access-denied';
import { AdminApplicationShell, type AdminBreadcrumb } from './admin-application-shell';
import { AdminDataUnavailableState } from './admin-data-unavailable';

/**
 * Shared guard wrapper for server-rendered admin operational pages so
 * unprovisioned DB states and permission denials share consistent UI handling.
 */
export function renderGuardedAdminPage(
  access: AdminPageAccessResult,
  options: {
    readonly pageTitle: string;
    readonly pageSubtitle?: string;
    readonly breadcrumbs?: ReadonlyArray<AdminBreadcrumb>;
    readonly unavailableTitle: string;
    readonly unavailableDescription: string;
  },
  renderAuthorized: (context: AuthenticatedStaffContext) => ReactNode,
): ReactNode {
  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title={options.unavailableTitle}
          description={options.unavailableDescription}
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle={options.pageTitle}
        breadcrumbs={options.breadcrumbs}
      >
        <AdminAccessDenied />
      </AdminApplicationShell>
    );
  }

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle={options.pageTitle}
      pageSubtitle={options.pageSubtitle}
      breadcrumbs={options.breadcrumbs}
    >
      {renderAuthorized(access.context)}
    </AdminApplicationShell>
  );
}
