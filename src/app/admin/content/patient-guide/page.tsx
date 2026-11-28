import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { loadOrSeedCmsPageByKey } from '@/server/cms/admin-cms-page-loader';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentPatientGuide' });

export default async function AdminContentPatientGuidePage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Patient Guide CMS',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Patient Guide' }],
        unavailableTitle: 'Patient Guide CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const detail = await loadOrSeedCmsPageByKey({
    caller: access.context,
    pageKey: 'patient-guide',
    defaultSlug: '/patient-guide',
    defaultTitleEn: 'Patient & Visitor Guide',
    defaultTitleTe: 'రోగులు మరియు సందర్శకుల మార్గదర్శి',
    correlationId: 'rsc-admin-cms-patient-guide',
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Patient Guide CMS',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Patient Guide' }],
      unavailableTitle: 'Patient Guide CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) =>
      detail ? (
        <CmsStructuredPageEditorWorkspace
          context={caller}
          initialPage={detail.page}
          initialRevisions={detail.revisions}
          initialApprovals={detail.approvals}
          sectionLabel="Patient Guide Editor"
          activeHref="/admin/content/patient-guide"
        />
      ) : (
        <p className="text-body-sm text-ink-secondary">Draft not initialized yet.</p>
      ),
  );
}
