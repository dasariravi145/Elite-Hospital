import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listActiveSessionsForStaff } from '@/services/admin/staff-authentication-service';
import { ActiveSessionsWorkspace } from '@/components/admin/active-sessions-workspace';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSessions' });

export default async function AdminSessionsPage() {
  const access = await requireAdminPageAccess();
  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Session Registry Unavailable"
          description="PostgreSQL database storage is required to review or revoke active staff sessions."
        />
      </div>
    );
  }

  if (access.status !== 'authorized') {
    return null;
  }

  const sessions = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listActiveSessionsForStaff(
      {
        caller: access.context,
        targetStaffId: access.context.staff.id,
        correlationId: 'rsc-own-sessions',
      },
      uow,
    );
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Active Sessions"
      pageSubtitle="Review server-validated sessions across your staff account and terminate inactive or unrecognised sessions."
      breadcrumbs={[{ label: 'Active Sessions' }]}
    >
      <ActiveSessionsWorkspace initialSessions={sessions} />
    </AdminApplicationShell>
  );
}
