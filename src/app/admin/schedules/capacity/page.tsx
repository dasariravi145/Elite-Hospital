import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { OpdCapacitySettingsWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedulesCapacity' });

export default async function AdminSchedulesCapacityPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'OPD Capacity & General Timing Settings',
        breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Capacity & OPD' }],
        unavailableTitle: 'Capacity Settings Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to inspect OPD timing and capacity configurations.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const reads = uow.getReadRepositories();
    const [settings, capacityRules] = await Promise.all([
      reads.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
      reads.consultantGovernance.listCapacityRules({}),
    ]);
    return { settings, capacityRules };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'OPD Capacity & General Timing Settings',
      pageSubtitle:
        'Configure hospital general OPD timings, advance booking window, and consultant session capacity caps.',
      breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Capacity & OPD' }],
      unavailableTitle: 'Capacity Settings Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <OpdCapacitySettingsWorkspace
        context={caller}
        initialSettings={data.settings}
        capacityRules={data.capacityRules}
      />
    ),
  );
}
