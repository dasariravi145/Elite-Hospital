import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listCmsFacilitiesForAdmin } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsFacilitiesWorkspace } from '@/components/admin/cms/cms-treatments-facilities-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentFacilities' });

export default async function AdminContentFacilitiesPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Hospital Facilities CMS',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Facilities' }],
        unavailableTitle: 'Facilities CMS Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) =>
    listCmsFacilitiesForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-facilities' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Facilities CMS',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Facilities' }],
      unavailableTitle: 'Facilities CMS Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsFacilitiesWorkspace context={caller} initialFacilities={items} />,
  );
}
