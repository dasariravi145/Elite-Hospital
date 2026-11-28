import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listHospitalClosuresForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { HospitalClosuresWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedulesClosures' });

export default async function AdminSchedulesClosuresPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Hospital Closures & Holidays',
        breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Closures' }],
        unavailableTitle: 'Hospital Closures Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to manage hospital holiday closures.',
      },
      () => null,
    );
  }

  const closures = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listHospitalClosuresForAdmin(
      { caller: access.context, correlationId: 'rsc-sched-closures' },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Closures & Holidays',
      pageSubtitle:
        'Configure OPD holiday notices and department closures while keeping emergency ambulance contact visible.',
      breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Closures' }],
      unavailableTitle: 'Hospital Closures Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <HospitalClosuresWorkspace
        context={caller}
        initialClosures={closures}
      />
    ),
  );
}
