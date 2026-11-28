import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listLegalDocumentsForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsLegalDocumentsWorkspace } from '@/components/admin/cms/cms-reviews-careers-legal-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminLegal' });

export default async function AdminLegalPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['content.read', 'legal_content.review', 'legal_content.publish'],
  });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Legal Documents & Versions',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Legal Documents' }],
        unavailableTitle: 'Legal Governance Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) =>
    listLegalDocumentsForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-legal' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Versioned Legal Documents & Policy Approvals',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Legal Documents' }],
      unavailableTitle: 'Legal Governance Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsLegalDocumentsWorkspace context={caller} initialLegalDocs={items} />,
  );
}
