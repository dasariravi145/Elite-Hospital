import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { createCommunicationProviderRegistry } from '@/services/communications/communication-providers';
import { getSystemHealthOverviewForAdmin } from '@/services/governance/finops-health-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { SystemHealthAndAlertsClient } from '@/components/admin/governance/finops-and-health-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminOperationsHealth' });

export default async function AdminOperationsHealthPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['operations.health.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Unified Operational Health & Alerts',
        breadcrumbs: [{ label: 'System Health & Alerts' }],
        unavailableTitle: 'System Health Workspace Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to load system health indicators.',
      },
      () => null,
    );
  }

  const env = getServerEnv();
  const health = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getSystemHealthOverviewForAdmin({
      caller: access.context,
      env,
      uow,
      providers: createCommunicationProviderRegistry(env),
      correlationId: 'rsc-admin-ops-health',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Unified Operational Health & Alerts',
      pageSubtitle:
        'Monitor backlog counts, failure indicators, deduplicated operational alerts, and cooldown acknowledgements.',
      breadcrumbs: [{ label: 'System Health & Alerts' }],
      unavailableTitle: 'System Health Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <SystemHealthAndAlertsClient
        initialHealth={health}
        canAcknowledgeAlerts={caller.permissions.includes('automation.manage')}
      />
    ),
  );
}
