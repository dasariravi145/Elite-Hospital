import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildConsultantDisplayLabel } from '@/domain/appointments/reception-dto-mappers';
import { toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { NewAssistedBookingForm } from '@/components/admin/appointments/new-assisted-booking-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentsNew',
});

export default async function AdminNewAppointmentPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['appointments.create'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Record Assisted Appointment Request',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: 'New Assisted Booking' },
        ],
        unavailableTitle: 'Booking Entry Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to record assisted appointments.',
      },
      () => null,
    );
  }

  const lookup = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const repos = uow.getReadRepositories();
    const [specialities, consultants] = await Promise.all([
      repos.receptionOps.listOperationalSpecialities(),
      repos.receptionOps.listOperationalConsultants(),
    ]);
    return {
      specialities: specialities
        .filter((s) => s.appointmentRequestEligible)
        .map((s) => ({ id: s.id, slug: s.slug, name: s.name })),
      consultants: consultants
        .filter(
          (c) =>
            c.verificationStatus === 'verified' && c.appointmentRequestEligible,
        )
        .map((c) => ({
          id: c.id,
          displayName: buildConsultantDisplayLabel(c) ?? c.fullName,
          primarySpecialityId: c.primarySpecialityId,
          additionalSpecialityIds: c.additionalSpecialityIds,
        })),
    };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Record Assisted Appointment Request',
      pageSubtitle:
        'Create telephone, walk-in, or reception-desk consultation requests cleanly under Elite Hospital privacy notice rules.',
      breadcrumbs: [
        { label: 'Appointments', href: '/admin/appointments' },
        { label: 'New Assisted Booking' },
      ],
      unavailableTitle: 'Booking Entry Unavailable',
      unavailableDescription: '',
    },
    () => (
      <NewAssistedBookingForm
        defaultIstDate={toHospitalIsoDate(new Date())}
        specialities={lookup.specialities}
        consultants={lookup.consultants}
      />
    ),
  );
}
