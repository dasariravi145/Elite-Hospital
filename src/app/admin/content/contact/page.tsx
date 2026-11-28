import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { loadOrSeedCmsPageByKey } from '@/server/cms/admin-cms-page-loader';
import { listHospitalFactsForAdmin } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsApprovalsAndFactsWorkspace } from '@/components/admin/cms/cms-overview-and-approvals-workspace';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentContact' });

export default async function AdminContentContactPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Contact & Verified Identity Facts',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Contact & Facts' }],
        unavailableTitle: 'Contact CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const [detail, facts] = await Promise.all([
    loadOrSeedCmsPageByKey({
      caller: access.context,
      pageKey: 'contact',
      defaultSlug: '/contact',
      defaultTitleEn: 'Contact Elite Hospital, Tirupati',
      defaultTitleTe: 'ఎలైట్ హాస్పిటల్ తిరుపతి సంప్రదింపు',
      correlationId: 'rsc-admin-cms-contact',
    }),
    withRequestDatabase(async (db) =>
      listHospitalFactsForAdmin(
        { caller: access.context, correlationId: 'rsc-admin-cms-contact-facts' },
        new PostgresUnitOfWorkManager(db),
      ),
    ),
  ]);

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Contact Page & Verified Hospital Identity Facts',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Contact & Facts' }],
      unavailableTitle: 'Contact CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <div className="space-y-8">
        <CmsApprovalsAndFactsWorkspace
          context={caller}
          initialFacts={facts}
          pendingPages={[]}
          pendingTreatments={[]}
          pendingArticles={[]}
          pendingLegalDocs={[]}
        />
        {detail && (
          <CmsStructuredPageEditorWorkspace
            context={caller}
            initialPage={detail.page}
            initialRevisions={detail.revisions}
            initialApprovals={detail.approvals}
            sectionLabel="Contact Page Sections"
            activeHref="/admin/content/contact"
          />
        )}
      </div>
    ),
  );
}
