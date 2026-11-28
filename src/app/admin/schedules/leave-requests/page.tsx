import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listLeaveRequestsForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { LeaveRequestsWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSchedulesLeaveRequests' });

export default async function AdminSchedulesLeaveRequestsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: [
      'schedules.read',
      'schedules.manage',
      'schedules.request_leave',
      'schedules.review_leave',
    ],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Consultant Leave Requests',
        breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Leave Requests' }],
        unavailableTitle: 'Leave Queue Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to manage consultant leave requests.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [leaves, directory] = await Promise.all([
      listLeaveRequestsForAdmin(
        { caller: access.context, correlationId: 'rsc-sched-leave-queue' },
        uow,
      ),
      uow
        .getReadRepositories()
        .consultantGovernance.listConsultantsDirectory({
          assignedConsultantIdFilter: access.context.permissions.includes('schedules.read')
            ? undefined
            : access.context.staff.linkedConsultantId ?? undefined,
          pagination: { limit: 50, offset: 0 },
        }),
    ]);
    return { leaves, consultants: directory.items };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Consultant Leave Approval Queue',
      pageSubtitle:
        'Impact-checked leave submissions, conflict flagging, and self-service withdrawals without silent patient cancellations.',
      breadcrumbs: [{ label: 'Schedules', href: '/admin/schedules' }, { label: 'Leave Requests' }],
      unavailableTitle: 'Leave Queue Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <LeaveRequestsWorkspace
        context={caller}
        consultants={data.consultants}
        initialLeaves={data.leaves}
      />
    ),
  );
}
