import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { loadOrSeedCmsPageByKey } from '@/server/cms/admin-cms-page-loader';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentAbout' });

export default async function AdminContentAboutPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'About Hospital Content',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'About' }],
        unavailableTitle: 'About CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const detail = await loadOrSeedCmsPageByKey({
    caller: access.context,
    pageKey: 'about',
    defaultSlug: '/about',
    defaultTitleEn: 'About Elite Hospital, Tirupati',
    defaultTitleTe: 'ఎలైట్ హాస్పిటల్ తిరుపతి గురించి',
    correlationId: 'rsc-admin-cms-about',
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'About Hospital Content',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'About' }],
      unavailableTitle: 'About CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) =>
      detail ? (
        <CmsStructuredPageEditorWorkspace
          context={caller}
          initialPage={detail.page}
          initialRevisions={detail.revisions}
          initialApprovals={detail.approvals}
          sectionLabel="About Page Editor"
          activeHref="/admin/content/about"
        />
      ) : (
        <p className="text-body-sm text-ink-secondary">Draft not initialized yet.</p>
      ),
  );
}
