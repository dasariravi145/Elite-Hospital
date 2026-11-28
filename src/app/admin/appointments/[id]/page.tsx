import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildConsultantDisplayLabel } from '@/domain/appointments/reception-dto-mappers';
import { DomainError } from '@/domain/errors';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAdminAppointmentDetail } from '@/services/admin/reception-appointments-service';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AppointmentDetailWorkspace } from '@/components/admin/appointments/appointment-detail-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentDetail',
});

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminAppointmentDetailPage(props: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const { id } = await props.params;
  if (!UUID_RE.test(id)) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['appointments.read', 'appointments.read_assigned'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Appointment Dossier',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: 'Dossier' },
        ],
        unavailableTitle: 'Appointment Dossier Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to load appointment details.',
      },
      () => null,
    );
  }

  try {
    const data = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      const [detail, consultants] = await Promise.all([
        getAdminAppointmentDetail(
          {
            caller: access.context,
            appointmentId: id,
            correlationId: 'rsc-admin-appointment-detail',
          },
          uow,
        ),
        uow.getReadRepositories().receptionOps.listOperationalConsultants(),
      ]);
      return {
        detail,
        consultants: consultants.map((c) => ({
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
        pageTitle: `Appointment ${data.detail.referenceCode}`,
        pageSubtitle:
          'Authorised consultation dossier, slot allocation control, reschedule management, and non-clinical operational coordination.',
        breadcrumbs: [
          { label: 'Appointments', href: '/admin/appointments' },
          { label: data.detail.referenceCode },
        ],
        unavailableTitle: 'Appointment Dossier Unavailable',
        unavailableDescription: '',
      },
      (caller) => (
        <AppointmentDetailWorkspace
          caller={caller}
          initialDetail={data.detail}
          consultants={data.consultants}
        />
      ),
    );
  } catch (err) {
    if (err instanceof DomainError && err.code === 'ACCESS_DENIED') {
      return (
        <AdminApplicationShell
          context={access.context}
          pageTitle="Appointment Access Restricted"
          breadcrumbs={[
            { label: 'Appointments', href: '/admin/appointments' },
            { label: 'Restricted' },
          ]}
        >
          <AdminAccessDenied />
        </AdminApplicationShell>
      );
    }
    notFound();
  }
}
