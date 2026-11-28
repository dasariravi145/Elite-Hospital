import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listSpecialitiesForAdmin } from '@/services/admin/consultant-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { SpecialitiesDirectoryAdminWorkspace } from '@/components/admin/specialities/speciality-governance-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSpecialities' });

export default async function AdminSpecialitiesPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['specialities.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Medical Specialities Governance',
        breadcrumbs: [{ label: 'Specialities' }],
        unavailableTitle: 'Specialities Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to manage medical specialities.',
      },
      () => null,
    );
  }

  const specialities = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listSpecialitiesForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-specialities' },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Medical Specialities Governance',
      pageSubtitle:
        'Manage approved specialities, clinical content review sign-offs, and appointment request eligibility.',
      breadcrumbs: [{ label: 'Specialities' }],
      unavailableTitle: 'Specialities Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <SpecialitiesDirectoryAdminWorkspace
        context={caller}
        specialities={specialities}
      />
    ),
  );
}
