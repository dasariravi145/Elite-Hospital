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

export default async function AdminAutomationWorkflowsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['automation.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'n8n Workflow Registry',
        breadcrumbs: [{ label: 'Automation', href: '/admin/automation' }, { label: 'Workflows' }],
        unavailableTitle: 'Workflow Registry Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to load workflow metadata.',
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
      correlationId: 'rsc-admin-automation-workflows',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'n8n Workflow Registry',
      pageSubtitle:
        'Read-only catalog of exported hospital event, reminder, callback, and recovery workflow integrations.',
      breadcrumbs: [{ label: 'Automation', href: '/admin/automation' }, { label: 'Workflows' }],
      unavailableTitle: 'Workflow Registry Unavailable',
      unavailableDescription: '',
    },
    () => <AutomationOverviewAndWorkflowsClient overview={overview} />,
  );
}
