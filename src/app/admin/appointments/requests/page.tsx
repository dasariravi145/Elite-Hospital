import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listAdminAppointmentsDirectory } from '@/services/admin/reception-appointments-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AppointmentsDirectoryWorkspace } from '@/components/admin/appointments/appointments-directory-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentsRequests',
});

export default async function AdminAppointmentRequestsQueuePage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['appointments.read', 'appointments.review'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Unreviewed Appointment Requests',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: 'Requests Queue' },
        ],
        unavailableTitle: 'Requests Queue Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to load incoming requests.',
      },
      () => null,
    );
  }

  const initialData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listAdminAppointmentsDirectory(
      {
        caller: access.context,
        status: 'REQUESTED',
        limit: 20,
        offset: 0,
        correlationId: 'rsc-admin-requests-queue',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Unreviewed Appointment Requests',
      pageSubtitle:
        'Triage newly submitted public website, reception desk, walk-in, and telephone consultation requests.',
      breadcrumbs: [
        { label: 'Appointments', href: '/admin/appointments' },
        { label: 'Requests Queue' },
      ],
      unavailableTitle: 'Requests Queue Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <AppointmentsDirectoryWorkspace
        caller={caller}
        initialMode="requests_triage"
        initialData={initialData}
      />
    ),
  );
}
