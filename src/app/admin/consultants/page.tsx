import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listConsultantsForAdmin } from '@/services/admin/consultant-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ConsultantDirectoryWorkspace } from '@/components/admin/consultants/consultant-directory-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminConsultants' });

export default async function AdminConsultantsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['consultants.read', 'consultants.read_own'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Consultant Governance Directory',
        breadcrumbs: [{ label: 'Consultants' }],
        unavailableTitle: 'Consultants Directory Unavailable',
        unavailableDescription:
          'PostgreSQL database connectivity is required to inspect hospital consultant profiles.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [directory, specialities] = await Promise.all([
      listConsultantsForAdmin(
        { caller: access.context, limit: 50, offset: 0, correlationId: 'rsc-admin-consultants' },
        uow,
      ),
      uow.getReadRepositories().consultantGovernance.listSpecialitiesGovernance(),
    ]);
    return { directory, specialities };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Consultant Governance Directory',
      pageSubtitle:
        'Manage verified doctor profiles, clinical registration verification, publication snapshots, and OPD eligibility.',
      breadcrumbs: [{ label: 'Consultants' }],
      unavailableTitle: 'Consultants Directory Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ConsultantDirectoryWorkspace
        context={caller}
        initialItems={data.directory.items}
        initialTotal={data.directory.totalCount}
        specialities={data.specialities}
      />
    ),
  );
}
