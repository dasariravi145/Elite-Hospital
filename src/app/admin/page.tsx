import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAdminDashboardSummary } from '@/services/admin/admin-operations-service';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDashboardOverview } from '@/components/admin/admin-dashboard-overview';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'admin' });

export default async function AdminDashboardPage() {
  const access = await requireAdminPageAccess();
  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Administration Workspace Database Unavailable"
          description="PostgreSQL database storage (`DATABASE_URL`) is not provisioned in this runtime environment."
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle="Hospital Operations"
      >
        <AdminDataUnavailableState
          title="Dashboard Access Restricted"
          description="Your staff account has no active dashboard visibility."
          showLoginAction={false}
        />
      </AdminApplicationShell>
    );
  }

  const summary = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getAdminDashboardSummary(
      { caller: access.context, correlationId: 'rsc-admin-dashboard' },
      uow,
    );
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Hospital Operations"
      pageSubtitle="Internal operational overview and role-scoped administrative workspace for Elite Hospital, Tirupati."
    >
      <AdminDashboardOverview context={access.context} summary={summary} />
    </AdminApplicationShell>
  );
}
