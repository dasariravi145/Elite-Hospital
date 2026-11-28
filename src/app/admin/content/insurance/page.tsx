import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { loadOrSeedCmsPageByKey } from '@/server/cms/admin-cms-page-loader';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentInsurance' });

export default async function AdminContentInsurancePage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Insurance & Billing CMS',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Insurance' }],
        unavailableTitle: 'Insurance CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const detail = await loadOrSeedCmsPageByKey({
    caller: access.context,
    pageKey: 'insurance',
    defaultSlug: '/insurance',
    defaultTitleEn: 'Insurance & Billing Guidance',
    defaultTitleTe: 'బీమా మరియు బిల్లింగ్ సమాచారం',
    correlationId: 'rsc-admin-cms-insurance',
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Insurance & Billing Guidance CMS',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Insurance' }],
      unavailableTitle: 'Insurance CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) =>
      detail ? (
        <CmsStructuredPageEditorWorkspace
          context={caller}
          initialPage={detail.page}
          initialRevisions={detail.revisions}
          initialApprovals={detail.approvals}
          sectionLabel="Insurance Guidance Editor"
          activeHref="/admin/content/insurance"
        />
      ) : (
        <p className="text-body-sm text-ink-secondary">Draft not initialized yet.</p>
      ),
  );
}
