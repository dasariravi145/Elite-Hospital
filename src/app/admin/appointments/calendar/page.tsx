import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAppointmentsCalendarWindow } from '@/services/admin/reception-appointments-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AppointmentsCalendarWorkspace } from '@/components/admin/appointments/appointments-calendar-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentsCalendar',
});

export default async function AdminAppointmentsCalendarPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['appointments.read', 'appointments.read_assigned'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Appointment Calendar (IST)',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: 'Calendar' },
        ],
        unavailableTitle: 'OPD Calendar Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to load consultant consultation calendars.',
      },
      () => null,
    );
  }

  const todayIst = toHospitalIsoDate(new Date());
  const initialData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getAppointmentsCalendarWindow(
      {
        caller: access.context,
        dateIso: todayIst,
        viewMode: 'day',
        correlationId: 'rsc-admin-calendar',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'OPD Consultation Calendar (Asia/Kolkata IST)',
      pageSubtitle:
        'View day, week, and month consultant schedule capacity, approved closures, exceptions, and confirmed patient slots.',
      breadcrumbs: [
        { label: 'Appointments', href: '/admin/appointments' },
        { label: 'Calendar' },
      ],
      unavailableTitle: 'OPD Calendar Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <AppointmentsCalendarWorkspace
        caller={caller}
        initialDateIso={todayIst}
        initialData={initialData}
      />
    ),
  );
}
