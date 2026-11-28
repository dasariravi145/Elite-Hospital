import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listPatientExperiencesForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsReviewsWorkspace } from '@/components/admin/cms/cms-reviews-careers-legal-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminReviews' });

export default async function AdminReviewsPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Patient Experiences Governance',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Patient Experiences' }],
        unavailableTitle: 'Patient Experiences Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) =>
    listPatientExperiencesForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-reviews' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Consented Patient Experiences Governance',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Patient Experiences' }],
      unavailableTitle: 'Patient Experiences Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsReviewsWorkspace context={caller} initialExperiences={items} />,
  );
}
