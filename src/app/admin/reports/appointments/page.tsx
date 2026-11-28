import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAppointmentOperationalAnalytics } from '@/services/admin/reception-appointments-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AppointmentReportsWorkspace } from '@/components/admin/reports/appointment-reports-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminAppointmentReports',
});

export default async function AdminAppointmentReportsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['reports.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Appointment Operational Reports',
        breadcrumbs: [{ label: 'Operational Reports' }],
        unavailableTitle: 'Operational Reports Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to generate aggregate appointment analytics.',
      },
      () => null,
    );
  }

  const initialReport = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getAppointmentOperationalAnalytics(
      {
        caller: access.context,
        correlationId: 'rsc-admin-reports-appointments',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Appointment & Enquiry Operational Reports',
      pageSubtitle:
        'Strict aggregate hospital counts across IST dates without patient-level PII exports.',
      breadcrumbs: [{ label: 'Operational Reports' }],
      unavailableTitle: 'Operational Reports Unavailable',
      unavailableDescription: '',
    },
    () => <AppointmentReportsWorkspace initialReport={initialReport} />,
  );
}
