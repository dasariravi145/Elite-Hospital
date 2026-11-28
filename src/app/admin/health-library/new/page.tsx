import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsHealthArticleEditorWorkspace } from '@/components/admin/cms/cms-health-library-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminHealthLibraryNew' });

export default async function AdminHealthLibraryNewPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.create'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'New Health Library Article',
        breadcrumbs: [
          { label: 'CMS', href: '/admin/content' },
          { label: 'Health Library', href: '/admin/health-library' },
          { label: 'New Article' },
        ],
        unavailableTitle: 'Article Composer Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Author Health Library Article',
      breadcrumbs: [
        { label: 'CMS', href: '/admin/content' },
        { label: 'Health Library', href: '/admin/health-library' },
        { label: 'New Article' },
      ],
      unavailableTitle: 'Article Composer Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsHealthArticleEditorWorkspace context={caller} />,
  );
}
