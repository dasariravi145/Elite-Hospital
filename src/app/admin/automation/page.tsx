import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAutomationOverviewForAdmin } from '@/services/governance/automation-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AutomationOverviewAndWorkflowsClient } from '@/components/admin/governance/automation-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAutomation' });

export default async function AdminAutomationOverviewPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['automation.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'n8n Automation & Outbox Control',
        breadcrumbs: [{ label: 'Automation' }],
        unavailableTitle: 'Automation Monitor Database Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to inspect outbox and workflow state.',
      },
      () => null,
    );
  }

  const overview = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getAutomationOverviewForAdmin({
      caller: access.context,
      env: getServerEnv(),
      uow,
      correlationId: 'rsc-admin-automation-overview',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'n8n Automation & Outbox Control',
      pageSubtitle:
        'Monitor transactional outbox queues, stale leases, workflow integration capability, and safe retry governance.',
      breadcrumbs: [{ label: 'Automation' }],
      unavailableTitle: 'Automation Overview Unavailable',
      unavailableDescription: '',
    },
    () => <AutomationOverviewAndWorkflowsClient overview={overview} />,
  );
}
