import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ConsultantProfileEditorWorkspace } from '@/components/admin/consultants/consultant-profile-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminConsultantNew' });

export default async function AdminConsultantCreatePage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['consultants.write'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'New Consultant Profile',
        breadcrumbs: [{ label: 'Consultants', href: '/admin/consultants' }, { label: 'New' }],
        unavailableTitle: 'Consultant Creation Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to create consultant profiles.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const repos = uow.getReadRepositories().consultantGovernance;
    const [specialities, mediaAssets] = await Promise.all([
      repos.listSpecialitiesGovernance(),
      repos.listManagedMediaAssets(),
    ]);
    return { specialities, mediaAssets };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'New Consultant Profile',
      pageSubtitle:
        'Create a governed draft consultant profile with bilingual fields and approved medical speciality links.',
      breadcrumbs: [{ label: 'Consultants', href: '/admin/consultants' }, { label: 'New' }],
      unavailableTitle: 'Consultant Creation Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ConsultantProfileEditorWorkspace
        context={caller}
        mode="create"
        specialities={data.specialities}
        mediaAssets={data.mediaAssets}
      />
    ),
  );
}
