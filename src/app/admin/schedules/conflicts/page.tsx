import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listScheduleConflictTasksForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ScheduleConflictsWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedulesConflicts' });

export default async function AdminSchedulesConflictsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Schedule Conflict Resolution',
        breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Conflicts' }],
        unavailableTitle: 'Schedule Conflicts Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to review operational schedule conflicts.',
      },
      () => null,
    );
  }

  const conflicts = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listScheduleConflictTasksForAdmin(
      { caller: access.context, correlationId: 'rsc-sched-conflicts-page' },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Schedule Conflict Resolution Queue',
      pageSubtitle:
        'Triage confirmed appointments affected by consultant leave, schedule changes, closures, or capacity caps.',
      breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Conflicts' }],
      unavailableTitle: 'Schedule Conflicts Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ScheduleConflictsWorkspace
        context={caller}
        initialConflicts={conflicts}
      />
    ),
  );
}
