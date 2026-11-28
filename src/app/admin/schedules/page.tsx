import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import {
  listLeaveRequestsForAdmin,
  listScheduleConflictTasksForAdmin,
} from '@/services/admin/schedule-governance-service';
import { hasStaffPermission } from '@/services/admin/staff-authorisation-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { SchedulesOverviewWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedules' });

export default async function AdminSchedulesPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage', 'schedules.request_leave'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'OPD Schedules & Availability Overview',
        breadcrumbs: [{ label: 'Schedules' }],
        unavailableTitle: 'Schedule Operations Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to inspect OPD schedules and leave operations.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [pendingLeaves, openConflicts, settings] = await Promise.all([
      listLeaveRequestsForAdmin(
        { caller: access.context, status: 'REQUESTED', correlationId: 'rsc-sched-leaves' },
        uow,
      ),
      hasStaffPermission(access.context, 'schedules.read')
        ? listScheduleConflictTasksForAdmin(
            { caller: access.context, resolutionStatus: 'OPEN', correlationId: 'rsc-sched-conflicts' },
            uow,
          )
        : Promise.resolve([]),
      uow.getReadRepositories().hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
    ]);
    return {
      pendingLeaveCount: pendingLeaves.length,
      openConflictCount: openConflicts.length,
      settings,
    };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'OPD Schedules & Availability Overview',
      pageSubtitle:
        'Hospital OPD timings, recurring consultant schedules, capacity caps, leave triage, closures, and conflict resolution.',
      breadcrumbs: [{ label: 'Schedules' }],
      unavailableTitle: 'Schedule Operations Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <SchedulesOverviewWorkspace
        context={caller}
        openConflictCount={data.openConflictCount}
        pendingLeaveCount={data.pendingLeaveCount}
        settings={data.settings}
      />
    ),
  );
}
