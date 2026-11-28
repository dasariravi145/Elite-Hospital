import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { DomainError } from '@/domain/errors';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getConsultantDossierForAdmin } from '@/services/admin/consultant-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ConsultantProfileEditorWorkspace } from '@/components/admin/consultants/consultant-profile-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminConsultantEdit' });

export default async function AdminConsultantEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['consultants.write', 'consultants.request_profile_update'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Edit Consultant Profile',
        breadcrumbs: [{ label: 'Consultants', href: '/admin/consultants' }, { label: 'Edit' }],
        unavailableTitle: 'Consultant Editor Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to edit consultant profiles.',
      },
      () => null,
    );
  }

  let data;
  try {
    data = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      const repos = uow.getReadRepositories().consultantGovernance;
      const [dossier, specialities, mediaAssets] = await Promise.all([
        getConsultantDossierForAdmin(
          { caller: access.context, consultantId: id, correlationId: 'rsc-consultant-edit' },
          uow,
        ),
        repos.listSpecialitiesGovernance(),
        repos.listManagedMediaAssets(),
      ]);
      return { dossier, specialities, mediaAssets };
    });
  } catch (err) {
    if (err instanceof DomainError && err.code === 'RESOURCE_NOT_FOUND') {
      notFound();
    }
    throw err;
  }

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: `Edit: ${data.dossier.displayName}`,
      pageSubtitle:
        'Edits save safely into draft state without overwriting approved live public profile snapshots.',
      breadcrumbs: [
        { label: 'Consultants', href: '/admin/consultants' },
        { label: data.dossier.displayName, href: `/admin/consultants/${id}` },
        { label: 'Edit' },
      ],
      unavailableTitle: 'Consultant Editor Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ConsultantProfileEditorWorkspace
        context={caller}
        mode="edit"
        dossier={data.dossier}
        specialities={data.specialities}
        mediaAssets={data.mediaAssets}
      />
    ),
  );
}
