import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listSeoAndRedirectsForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { listEligiblePublicKnowledgeSourcesFromUow } from '@/services/admin/cms-knowledge-publication-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsSeoWorkspace } from '@/components/admin/cms/cms-treatments-facilities-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentSeo' });

export default async function AdminContentSeoPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'SEO & Knowledge Sources',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'SEO & Knowledge' }],
        unavailableTitle: 'SEO CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [seoData, knowledgeSources] = await Promise.all([
      listSeoAndRedirectsForAdmin(
        { caller: access.context, correlationId: 'rsc-admin-cms-seo' },
        uow,
      ),
      listEligiblePublicKnowledgeSourcesFromUow(uow),
    ]);
    return { ...seoData, knowledgeSources };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'SEO, Sitemap Exclusions & Knowledge Readiness',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'SEO & Knowledge' }],
      unavailableTitle: 'SEO CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CmsSeoWorkspace
        context={caller}
        initialSeo={data.seoRecords}
        initialRedirects={data.redirects}
        knowledgeSources={data.knowledgeSources}
      />
    ),
  );
}
