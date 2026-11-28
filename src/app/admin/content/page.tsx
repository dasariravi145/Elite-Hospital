import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getCmsOverviewDashboardMetrics } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsOverviewWorkspace } from '@/components/admin/cms/cms-overview-and-approvals-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContent' });

export default async function AdminContentOverviewPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['content.read'],
  });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Website Content CMS',
        breadcrumbs: [{ label: 'Website Content' }],
        unavailableTitle: 'CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required for website content management.',
      },
      () => null,
    );
  }

  const metrics = await withRequestDatabase(async (db) =>
    getCmsOverviewDashboardMetrics(
      { caller: access.context, correlationId: 'rsc-admin-cms-overview' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Website Content CMS',
      pageSubtitle: 'Manage public pages, verified facts, media consent, health guides, and legal policy versions.',
      breadcrumbs: [{ label: 'Website Content' }],
      unavailableTitle: 'CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsOverviewWorkspace context={caller} metrics={metrics} />,
  );
}
