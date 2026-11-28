import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listGalleryAlbumsForAdmin } from '@/services/admin/cms-content-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsGalleryAlbumsWorkspace } from '@/components/admin/cms/cms-media-and-gallery-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminGallery' });

export default async function AdminGalleryPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Hospital Gallery Albums',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Gallery' }],
        unavailableTitle: 'Gallery Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const albums = await withRequestDatabase(async (db) =>
    listGalleryAlbumsForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-gallery' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Gallery Albums',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Gallery' }],
      unavailableTitle: 'Gallery Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsGalleryAlbumsWorkspace context={caller} initialAlbums={albums} />,
  );
}
