import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getHospitalSettingsFoundation } from '@/services/admin/admin-operations-service';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';
import { HospitalSettingsWorkspace } from '@/components/admin/hospital-settings-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSettings' });

export default async function AdminSettingsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['settings.read'],
  });

  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Hospital Settings Unavailable"
          description="PostgreSQL database storage is required to inspect or manage persisted hospital operational settings."
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle="Hospital Settings"
        breadcrumbs={[{ label: 'Hospital Settings' }]}
      >
        <AdminAccessDenied />
      </AdminApplicationShell>
    );
  }

  const initialSettings = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getHospitalSettingsFoundation(
      { caller: access.context, correlationId: 'rsc-settings' },
      uow,
    );
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Hospital Settings Foundation"
      pageSubtitle="Approved Tirupati campus configuration, OPD booking toggles, and non-secret security policy visibility."
      breadcrumbs={[{ label: 'Hospital Settings' }]}
    >
      <HospitalSettingsWorkspace initialSettings={initialSettings} />
    </AdminApplicationShell>
  );
}
