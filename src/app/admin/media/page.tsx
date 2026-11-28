import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listExtendedMediaForAdmin } from '@/services/admin/cms-content-governance-service';
import { isCloudflareR2Configured } from '@/services/admin/media-storage-adapter';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsMediaLibraryWorkspace } from '@/components/admin/cms/cms-media-and-gallery-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminMedia' });

export default async function AdminMediaPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read', 'media.manage'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Hospital Media Library',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Media Library' }],
        unavailableTitle: 'Media Library Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const assets = await withRequestDatabase(async (db) =>
    listExtendedMediaForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-media' },
      new PostgresUnitOfWorkManager(db),
    ),
  );
  const r2Configured = isCloudflareR2Configured();

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Media Library & Consent Governance',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Media Library' }],
      unavailableTitle: 'Media Library Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CmsMediaLibraryWorkspace
        context={caller}
        initialAssets={assets}
        r2Configured={r2Configured}
      />
    ),
  );
}
