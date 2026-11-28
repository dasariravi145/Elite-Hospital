import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsRevisionsWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentRevisions' });

export default async function AdminContentRevisionsPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Content Revisions History',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Revisions' }],
        unavailableTitle: 'Revisions Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const revisions = await withRequestDatabase(async (db) =>
    new PostgresUnitOfWorkManager(db)
      .getReadRepositories()
      .cmsContent.listRevisionsForEntity('cms_page'),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Immutable Content Revision Ledger',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Revisions' }],
      unavailableTitle: 'Revisions Unavailable',
      unavailableDescription: '',
    },
    () => <CmsRevisionsWorkspace revisions={revisions} />,
  );
}
