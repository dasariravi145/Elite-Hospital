import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getContentPageWithRevisionsForAdmin } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentPageDetail' });

export default async function AdminContentPageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Structured Page Editor',
        breadcrumbs: [
          { label: 'CMS', href: '/admin/content' },
          { label: 'Pages', href: '/admin/content/pages' },
          { label: 'Editor' },
        ],
        unavailableTitle: 'Editor Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  let detail;
  try {
    detail = await withRequestDatabase(async (db) =>
      getContentPageWithRevisionsForAdmin(
        { caller: access.context, pageId: id, correlationId: 'rsc-admin-cms-page-detail' },
        new PostgresUnitOfWorkManager(db),
      ),
    );
  } catch {
    notFound();
  }

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: `Edit Page: ${detail.page.title.en}`,
      breadcrumbs: [
        { label: 'CMS', href: '/admin/content' },
        { label: 'Pages', href: '/admin/content/pages' },
        { label: detail.page.pageKey },
      ],
      unavailableTitle: 'Editor Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CmsStructuredPageEditorWorkspace
        context={caller}
        initialPage={detail.page}
        initialRevisions={detail.revisions}
        initialApprovals={detail.approvals}
        activeHref="/admin/content/pages"
      />
    ),
  );
}
