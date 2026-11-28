import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import {
  listCmsTreatmentsForAdmin,
  listContentPagesForAdmin,
  listHospitalFactsForAdmin,
} from '@/services/admin/cms-content-governance-service';
import {
  listHealthArticlesForAdmin,
  listLegalDocumentsForAdmin,
} from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsApprovalsAndFactsWorkspace } from '@/components/admin/cms/cms-overview-and-approvals-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentApprovals' });

export default async function AdminContentApprovalsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['content.read', 'content.review', 'medical_content.review', 'facts.verify'],
  });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Content Approvals & Fact Verification',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Approvals & Facts' }],
        unavailableTitle: 'Approvals Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [facts, pages, treatments, articles, legalDocs] = await Promise.all([
      listHospitalFactsForAdmin({ caller: access.context, correlationId: 'rsc-cms-facts' }, uow),
      listContentPagesForAdmin({ caller: access.context, correlationId: 'rsc-cms-pages' }, uow),
      listCmsTreatmentsForAdmin({ caller: access.context, correlationId: 'rsc-cms-tr' }, uow),
      listHealthArticlesForAdmin({ caller: access.context, correlationId: 'rsc-cms-art' }, uow),
      listLegalDocumentsForAdmin({ caller: access.context, correlationId: 'rsc-cms-leg' }, uow),
    ]);
    return {
      facts,
      pendingPages: pages.filter((p) => p.status !== 'PUBLISHED'),
      pendingTreatments: treatments.filter((t) => t.status !== 'PUBLISHED'),
      pendingArticles: articles.filter((a) => a.status !== 'PUBLISHED'),
      pendingLegalDocs: legalDocs.filter((l) => l.status !== 'PUBLISHED'),
    };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Content Approvals & Hospital Fact Verification',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Approvals & Facts' }],
      unavailableTitle: 'Approvals Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CmsApprovalsAndFactsWorkspace
        context={caller}
        initialFacts={data.facts}
        pendingPages={data.pendingPages}
        pendingTreatments={data.pendingTreatments}
        pendingArticles={data.pendingArticles}
        pendingLegalDocs={data.pendingLegalDocs}
      />
    ),
  );
}
