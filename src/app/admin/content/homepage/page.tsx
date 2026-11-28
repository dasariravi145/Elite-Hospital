import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { loadOrSeedCmsPageByKey } from '@/server/cms/admin-cms-page-loader';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentHomepage' });

export default async function AdminContentHomepagePage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Homepage Content',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Homepage' }],
        unavailableTitle: 'Homepage CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const detail = await loadOrSeedCmsPageByKey({
    caller: access.context,
    pageKey: 'homepage',
    defaultSlug: '/',
    defaultTitleEn: 'Elite Hospital Homepage',
    defaultTitleTe: 'ఎలైట్ హాస్పిటల్ హోమ్‌పేజీ',
    correlationId: 'rsc-admin-cms-homepage',
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Homepage Content',
      pageSubtitle: 'Manage structured homepage blocks, announcements context, and publication preview.',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Homepage' }],
      unavailableTitle: 'Homepage CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) =>
      detail ? (
        <CmsStructuredPageEditorWorkspace
          context={caller}
          initialPage={detail.page}
          initialRevisions={detail.revisions}
          initialApprovals={detail.approvals}
          sectionLabel="Homepage Editor"
          activeHref="/admin/content/homepage"
        />
      ) : (
        <p className="text-body-sm text-ink-secondary">
          No persisted homepage CMS override exists yet; ask a Content Manager to initialize the draft.
        </p>
      ),
  );
}
