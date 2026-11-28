import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listFaqsForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsFaqsWorkspace } from '@/components/admin/cms/cms-treatments-facilities-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentFaqs' });

export default async function AdminContentFaqsPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Central FAQs Governance',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'FAQs' }],
        unavailableTitle: 'FAQs CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const faqs = await withRequestDatabase(async (db) =>
    listFaqsForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-faqs' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Central FAQs Governance',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'FAQs' }],
      unavailableTitle: 'FAQs CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsFaqsWorkspace context={caller} initialFaqs={faqs} />,
  );
}
