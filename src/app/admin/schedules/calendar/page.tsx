import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { addCalendarDaysIso, toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getConsolidatedScheduleCalendarForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ConsolidatedCalendarWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedulesCalendar' });

export default async function AdminSchedulesCalendarPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage', 'schedules.request_leave'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Consolidated OPD Schedule Calendar',
        breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Calendar' }],
        unavailableTitle: 'Schedule Calendar Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to load the consolidated OPD schedule calendar.',
      },
      () => null,
    );
  }

  const todayIst = toHospitalIsoDate(new Date());
  const dateToIso = addCalendarDaysIso(todayIst, 6);

  const calendar = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getConsolidatedScheduleCalendarForAdmin(
      {
        caller: access.context,
        dateFromIso: todayIst,
        dateToIso,
        correlationId: 'rsc-schedule-calendar',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Consolidated OPD Schedule Calendar (IST)',
      pageSubtitle:
        'Combined weekly consultant occupancy, approved leave dates, and hospital closure notices.',
      breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Calendar' }],
      unavailableTitle: 'Schedule Calendar Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ConsolidatedCalendarWorkspace
        context={caller}
        initialCalendar={calendar}
      />
    ),
  );
}
