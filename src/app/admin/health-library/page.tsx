import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listHealthArticlesForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsHealthArticlesListWorkspace } from '@/components/admin/cms/cms-health-library-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminHealthLibrary' });

export default async function AdminHealthLibraryPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['content.read', 'medical_content.review'],
  });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Health Library Governance',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Health Library' }],
        unavailableTitle: 'Health Library Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const articles = await withRequestDatabase(async (db) =>
    listHealthArticlesForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-health-library' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Health Library Articles & Medical Sign-Off',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Health Library' }],
      unavailableTitle: 'Health Library Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsHealthArticlesListWorkspace context={caller} initialArticles={articles} />,
  );
}
