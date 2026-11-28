import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listAdminAppointmentsDirectory } from '@/services/admin/reception-appointments-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AppointmentsDirectoryWorkspace } from '@/components/admin/appointments/appointments-directory-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAppointments' });

export default async function AdminAppointmentsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['appointments.read', 'appointments.read_assigned'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Appointment Operations Directory',
        breadcrumbs: [{ label: 'Appointments' }],
        unavailableTitle: 'Appointment Directory Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to load hospital appointment operations.',
      },
      () => null,
    );
  }

  const initialData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listAdminAppointmentsDirectory(
      {
        caller: access.context,
        limit: 20,
        offset: 0,
        correlationId: 'rsc-admin-appointments',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Appointment Operations Directory',
      pageSubtitle:
        'Review consultation requests, allocate OPD consultant schedules, track arrivals, and inspect lifecycle status in Asia/Kolkata IST.',
      breadcrumbs: [{ label: 'Appointments' }],
      unavailableTitle: 'Appointment Directory Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <AppointmentsDirectoryWorkspace caller={caller} initialData={initialData} />
    ),
  );
}
