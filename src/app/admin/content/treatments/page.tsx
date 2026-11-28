import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listCmsTreatmentsForAdmin } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsTreatmentsWorkspace } from '@/components/admin/cms/cms-treatments-facilities-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentTreatments' });

export default async function AdminContentTreatmentsPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Treatments & Procedures CMS',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Treatments' }],
        unavailableTitle: 'Treatments CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) =>
    listCmsTreatmentsForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-treatments' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Treatments & Procedures CMS',
      pageSubtitle: 'Manage procedure descriptions with mandatory independent medical review gates.',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Treatments' }],
      unavailableTitle: 'Treatments CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsTreatmentsWorkspace context={caller} initialTreatments={items} />,
  );
}
