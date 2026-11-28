import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { queryAuditLogsForAdmin } from '@/services/admin/admin-operations-service';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';
import { AuditLogsWorkspace } from '@/components/admin/audit-logs-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAuditLogs' });

export default async function AdminAuditLogsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['audit.read'],
  });

  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Audit Logs Unavailable"
          description="PostgreSQL database storage is required to inspect sanitised security and lifecycle audit logs."
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle="Audit Logs"
        breadcrumbs={[{ label: 'Audit Logs' }]}
      >
        <AdminAccessDenied />
      </AdminApplicationShell>
    );
  }

  const auditData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return queryAuditLogsForAdmin(
      { caller: access.context, limit: 25, offset: 0, correlationId: 'rsc-audit-logs' },
      uow,
    );
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Operational Audit Logs"
      pageSubtitle="Review redacted authentication, authorisation, and administrative lifecycle events."
      breadcrumbs={[{ label: 'Audit Logs' }]}
    >
      <AuditLogsWorkspace
        initialItems={auditData.items}
        initialTotalCount={auditData.totalCount}
      />
    </AdminApplicationShell>
  );
}
