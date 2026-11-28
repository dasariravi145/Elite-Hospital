import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listChangeRequestsForAdmin } from '@/services/admin/reception-appointments-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ChangeRequestsWorkspace } from '@/components/admin/appointments/change-requests-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentsChangeRequests',
});

export default async function AdminChangeRequestsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['appointments.read', 'appointments.read_assigned'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Patient Change Requests',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: 'Change Requests' },
        ],
        unavailableTitle: 'Change Requests Queue Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to load patient change requests.',
      },
      () => null,
    );
  }

  const initialData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listChangeRequestsForAdmin(
      {
        caller: access.context,
        status: 'PENDING',
        limit: 20,
        offset: 0,
        correlationId: 'rsc-admin-change-requests',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Patient Reschedule & Cancellation Requests',
      pageSubtitle:
        'Review self-service reschedule proposals and cancellation requests while preserving confirmed allocations until resolved.',
      breadcrumbs: [
        { label: 'Appointments', href: '/admin/appointments' },
        { label: 'Change Requests' },
      ],
      unavailableTitle: 'Change Requests Queue Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ChangeRequestsWorkspace caller={caller} initialData={initialData} />
    ),
  );
}
