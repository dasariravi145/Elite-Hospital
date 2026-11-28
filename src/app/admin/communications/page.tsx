import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listNotificationsForAdmin } from '@/services/communications/communication-admin-service';
import { createCommunicationProviderRegistry } from '@/services/communications/communication-providers';
import { getCommunicationsDashboardForAdmin } from '@/services/governance/communications-dashboard-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CommunicationsDashboardAndHistoryClient } from '@/components/admin/governance/communications-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminNotifications' });

export default async function AdminCommunicationsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['notifications.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Communications & Notification Operations',
        breadcrumbs: [{ label: 'Communications' }],
        unavailableTitle: 'Communications Workspace Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to monitor patient communications.',
      },
      () => null,
    );
  }

  const env = getServerEnv();
  const providers = createCommunicationProviderRegistry(env);

  const { dashboard, history } = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const [dash, hist] = await Promise.all([
      getCommunicationsDashboardForAdmin({
        caller: access.context,
        env,
        uow,
        providers,
        correlationId: 'rsc-admin-comm-dash',
      }),
      listNotificationsForAdmin({
        caller: access.context,
        uow,
        pagination: { limit: 25, offset: 0 },
        correlationId: 'rsc-admin-comm-hist',
      }),
    ]);
    return { dashboard: dash, history: hist };
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Communications & Notification Operations',
      pageSubtitle:
        'Monitor WhatsApp, email, and SMS lifecycle delivery, masked notification history, and INR channel costs.',
      breadcrumbs: [{ label: 'Communications' }],
      unavailableTitle: 'Communications Operations Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CommunicationsDashboardAndHistoryClient
        dashboard={dashboard}
        initialHistory={history.items}
        initialTotal={history.totalCount}
        canManageNotifications={caller.permissions.includes('notifications.manage')}
      />
    ),
  );
}
