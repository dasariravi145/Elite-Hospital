import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listScheduleExceptionsForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ScheduleExceptionsWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedulesExceptions' });

export default async function AdminSchedulesExceptionsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Date Schedule Exceptions',
        breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Exceptions' }],
        unavailableTitle: 'Exceptions Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to manage date-specific schedule overrides.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [exceptions, directory] = await Promise.all([
      listScheduleExceptionsForAdmin(
        { caller: access.context, correlationId: 'rsc-sched-exceptions' },
        uow,
      ),
      uow
        .getReadRepositories()
        .consultantGovernance.listConsultantsDirectory({ pagination: { limit: 50, offset: 0 } }),
    ]);
    return { exceptions, consultants: directory.items };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Date Schedule Exceptions',
      pageSubtitle:
        'Configure single-date consultation overrides, extra approved clinics, and unavailability blocks.',
      breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Exceptions' }],
      unavailableTitle: 'Exceptions Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ScheduleExceptionsWorkspace
        context={caller}
        consultants={data.consultants}
        initialExceptions={data.exceptions}
      />
    ),
  );
}
