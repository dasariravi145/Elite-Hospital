import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getHealthArticleForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsHealthArticleEditorWorkspace } from '@/components/admin/cms/cms-health-library-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminHealthLibraryDetail' });

export default async function AdminHealthLibraryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['content.read', 'medical_content.review'],
  });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Health Article Governance',
        breadcrumbs: [
          { label: 'CMS', href: '/admin/content' },
          { label: 'Health Library', href: '/admin/health-library' },
          { label: 'Article Review' },
        ],
        unavailableTitle: 'Article Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  let article;
  try {
    article = await withRequestDatabase(async (db) =>
      getHealthArticleForAdmin(
        { caller: access.context, articleId: id, correlationId: 'rsc-admin-cms-article-detail' },
        new PostgresUnitOfWorkManager(db),
      ),
    );
  } catch {
    notFound();
  }

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: `Health Article: ${article.title.en}`,
      breadcrumbs: [
        { label: 'CMS', href: '/admin/content' },
        { label: 'Health Library', href: '/admin/health-library' },
        { label: article.slug },
      ],
      unavailableTitle: 'Article Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsHealthArticleEditorWorkspace context={caller} initialArticle={article} />,
  );
}
