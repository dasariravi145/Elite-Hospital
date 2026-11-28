import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getNotificationDetailForAdmin } from '@/services/governance/communications-dashboard-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CommunicationDetailClient } from '@/components/admin/governance/communications-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminNotifications' });

export default async function AdminCommunicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['notifications.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Notification Audit Detail',
        breadcrumbs: [
          { label: 'Communications', href: '/admin/communications' },
          { label: 'Detail' },
        ],
        unavailableTitle: 'Notification Detail Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to load attempt and receipt history.',
      },
      () => null,
    );
  }

  const detail = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getNotificationDetailForAdmin({
      caller: access.context,
      notificationId: id,
      uow,
      correlationId: 'rsc-admin-comm-detail',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: `Notification: ${detail.record.eventName}`,
      pageSubtitle: 'Sanitised dispatch attempts and idempotent webhook receipt log.',
      breadcrumbs: [
        { label: 'Communications', href: '/admin/communications' },
        { label: detail.record.id.slice(0, 8) },
      ],
      unavailableTitle: 'Notification Detail Unavailable',
      unavailableDescription: '',
    },
    () => <CommunicationDetailClient detail={detail} />,
  );
}
