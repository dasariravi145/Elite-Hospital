import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { loadOrSeedCmsPageByKey } from '@/server/cms/admin-cms-page-loader';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentHealthCheckups' });

export default async function AdminContentHealthCheckupsPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Health Checkups CMS',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Health Checkups' }],
        unavailableTitle: 'Health Checkups CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const detail = await loadOrSeedCmsPageByKey({
    caller: access.context,
    pageKey: 'health-checkups',
    defaultSlug: '/health-checkups',
    defaultTitleEn: 'Preventive Health Checkups Guidance',
    defaultTitleTe: 'నివారణ ఆరోగ్య పరీక్షల మార్గదర్శి',
    requiresClinicalReview: true,
    correlationId: 'rsc-admin-cms-health-checkups',
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Preventive Health Checkups CMS',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Health Checkups' }],
      unavailableTitle: 'Health Checkups CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) =>
      detail ? (
        <CmsStructuredPageEditorWorkspace
          context={caller}
          initialPage={detail.page}
          initialRevisions={detail.revisions}
          initialApprovals={detail.approvals}
          sectionLabel="Health Checkups Editor"
          activeHref="/admin/content/health-checkups"
        />
      ) : (
        <p className="text-body-sm text-ink-secondary">Draft not initialized yet.</p>
      ),
  );
}
