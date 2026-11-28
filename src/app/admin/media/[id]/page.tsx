import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listExtendedMediaForAdmin } from '@/services/admin/cms-content-governance-service';
import { isCloudflareR2Configured } from '@/services/admin/media-storage-adapter';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsMediaLibraryWorkspace } from '@/components/admin/cms/cms-media-and-gallery-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminMediaDetail' });

export default async function AdminMediaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read', 'media.manage'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Media Asset Details',
        breadcrumbs: [
          { label: 'CMS', href: '/admin/content' },
          { label: 'Media Library', href: '/admin/media' },
          { label: 'Asset Details' },
        ],
        unavailableTitle: 'Media Asset Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const assets = await withRequestDatabase(async (db) =>
    listExtendedMediaForAdmin(
      { caller: access.context, includeArchived: true, correlationId: 'rsc-admin-media-detail' },
      new PostgresUnitOfWorkManager(db),
    ),
  );
  const selected = assets.find((a) => a.id === id);
  if (!selected) {
    notFound();
  }

  const r2Configured = isCloudflareR2Configured();

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: `Media Asset: ${selected.assetKey}`,
      breadcrumbs: [
        { label: 'CMS', href: '/admin/content' },
        { label: 'Media Library', href: '/admin/media' },
        { label: selected.assetKey },
      ],
      unavailableTitle: 'Media Asset Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CmsMediaLibraryWorkspace
        context={caller}
        initialAssets={assets}
        selectedAsset={selected}
        r2Configured={r2Configured}
      />
    ),
  );
}
