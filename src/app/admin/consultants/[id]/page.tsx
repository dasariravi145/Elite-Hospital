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
import { ConsultantDossierWorkspace } from '@/components/admin/consultants/consultant-dossier-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminConsultantDetail' });

export default async function AdminConsultantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['consultants.read', 'consultants.read_own'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Consultant Dossier',
        breadcrumbs: [{ label: 'Consultants', href: '/admin/consultants' }, { label: 'Dossier' }],
        unavailableTitle: 'Consultant Dossier Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to inspect consultant dossiers.',
      },
      () => null,
    );
  }

  let dossier;
  try {
    dossier = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return getConsultantDossierForAdmin(
        { caller: access.context, consultantId: id, correlationId: 'rsc-consultant-detail' },
        uow,
      );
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
      pageTitle: dossier.displayName,
      pageSubtitle: `Slug: ${dossier.slug} · Workflow: ${dossier.profileWorkflowStatus}`,
      breadcrumbs: [
        { label: 'Consultants', href: '/admin/consultants' },
        { label: dossier.displayName },
      ],
      unavailableTitle: 'Consultant Dossier Unavailable',
      unavailableDescription: '',
    },
    (caller) => <ConsultantDossierWorkspace context={caller} initialDossier={dossier} />,
  );
}
