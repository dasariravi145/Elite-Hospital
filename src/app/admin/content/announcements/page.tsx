import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listAnnouncementsForAdmin } from '@/services/admin/cms-editorial-modules-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CmsAnnouncementsWorkspace } from '@/components/admin/cms/cms-treatments-facilities-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminContentAnnouncements' });

export default async function AdminContentAnnouncementsPage() {
  const access = await requireAdminPageAccess({ requiredAnyPermissions: ['content.read'] });
  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Hospital Announcements',
        breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Announcements' }],
        unavailableTitle: 'Announcements Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) =>
    listAnnouncementsForAdmin(
      { caller: access.context, correlationId: 'rsc-admin-cms-announcements' },
      new PostgresUnitOfWorkManager(db),
    ),
  );

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Announcements & Operational Notices',
      breadcrumbs: [{ label: 'CMS', href: '/admin/content' }, { label: 'Announcements' }],
      unavailableTitle: 'Announcements Unavailable',
      unavailableDescription: '',
    },
    (caller) => <CmsAnnouncementsWorkspace context={caller} initialAnnouncements={items} />,
  );
}
