import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listContentPagesForAdmin } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsPagesListWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentPages' });

export default async function AdminContentPagesPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Website Pages',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Pages' }],
        unavailableTitle: 'Pages Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to manage website pages.',
      },
      () => null,
    );
  }

  const pages = await withRequestDatabase(async (db) =>
    listContentPagesForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-pages' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Website Pages',
      pageSubtitle: 'Draft, review, preview, schedule, and publish structured hospital pages.',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Pages' }],
      unavailableTitle: 'Pages Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsPagesListWorkspace context={caller} initialPages={pages} />,
  );
}
