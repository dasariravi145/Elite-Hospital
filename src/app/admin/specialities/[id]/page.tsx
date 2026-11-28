import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { DomainError } from '@/domain/errors';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getSpecialityDetailForAdmin } from '@/services/admin/consultant-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { SpecialityDetailAdminWorkspace } from '@/components/admin/specialities/speciality-governance-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSpecialityDetail' });

export default async function AdminSpecialityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['specialities.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Speciality Governance Detail',
        breadcrumbs: [{ label: 'Specialities', href: '/admin/specialities' }, { label: 'Detail' }],
        unavailableTitle: 'Speciality Governance Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to inspect medical specialities.',
      },
      () => null,
    );
  }

  let speciality;
  try {
    speciality = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return getSpecialityDetailForAdmin(
        { caller: access.context, specialityId: id, correlationId: 'rsc-speciality-detail' },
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
      pageTitle: speciality.name.en,
      pageSubtitle: `Slug: ${speciality.slug} · Clinical Review: ${speciality.medicalReviewStatus}`,
      breadcrumbs: [
        { label: 'Specialities', href: '/admin/specialities' },
        { label: speciality.name.en },
      ],
      unavailableTitle: 'Speciality Governance Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <SpecialityDetailAdminWorkspace
        context={caller}
        initialSpeciality={speciality}
      />
    ),
  );
}
