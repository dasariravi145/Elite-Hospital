import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listCareerOpeningsForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsCareersWorkspace } from '@/components/admin/cms/cms-reviews-careers-legal-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminCareers' });

export default async function AdminCareersPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Careers Administration',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Careers' }],
        unavailableTitle: 'Careers Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) =>
    listCareerOpeningsForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-careers' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Careers Governance',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Careers' }],
      unavailableTitle: 'Careers Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsCareersWorkspace context={caller} initialCareers={items} />,
  );
}
