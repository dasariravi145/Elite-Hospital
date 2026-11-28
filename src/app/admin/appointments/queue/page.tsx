import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listDailyQueueOperations } from '@/services/admin/reception-appointments-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { DailyQueueWorkspace } from '@/components/admin/appointments/daily-queue-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentsQueue',
});

export default async function AdminAppointmentsQueuePage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: [
      'appointments.read',
      'appointments.read_assigned',
      'appointments.check_in',
    ],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Today Check-In & Consultation Queue',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: 'Check-In Queue' },
        ],
        unavailableTitle: 'OPD Queue Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to manage daily check-in tokens.',
      },
      () => null,
    );
  }

  const initialData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listDailyQueueOperations(
      {
        caller: access.context,
        correlationId: 'rsc-admin-daily-queue',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Today Check-In & OPD Consultation Queue',
      pageSubtitle:
        'Check in today’s confirmed patients in Asia/Kolkata IST, issue unique sequential tokens, call patients, and complete visits.',
      breadcrumbs: [
        { label: 'Appointments', href: '/admin/appointments' },
        { label: 'Check-In Queue' },
      ],
      unavailableTitle: 'OPD Queue Unavailable',
      unavailableDescription: '',
    },
    (caller) => <DailyQueueWorkspace caller={caller} initialData={initialData} />,
  );
}
