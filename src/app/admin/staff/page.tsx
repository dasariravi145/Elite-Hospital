import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listStaffDirectoryForAdmin } from '@/services/admin/staff-lifecycle-service';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';
import { StaffDirectoryWorkspace } from '@/components/admin/staff-directory-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminStaff' });

export default async function AdminStaffPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['staff.read'],
  });

  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Staff Directory Unavailable"
          description="PostgreSQL database storage is required to load hospital staff records."
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle="Staff Management"
        breadcrumbs={[{ label: 'Staff Management' }]}
      >
        <AdminAccessDenied />
      </AdminApplicationShell>
    );
  }

  const directory = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listStaffDirectoryForAdmin(
      { caller: access.context, limit: 20, offset: 0, correlationId: 'rsc-staff-list' },
      uow,
    );
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Staff Management"
      pageSubtitle="Authorised staff directory, invitation onboarding, role overview, and lifecycle controls."
      breadcrumbs={[{ label: 'Staff Management' }]}
    >
      <StaffDirectoryWorkspace
        context={access.context}
        initialItems={directory.items}
        initialTotalCount={directory.totalCount}
      />
    </AdminApplicationShell>
  );
}
