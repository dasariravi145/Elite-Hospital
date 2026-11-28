import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getUnifiedFailureWorkspaceForAdmin } from '@/services/governance/automation-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AutomationFailureRecoveryClient } from '@/components/admin/governance/automation-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAutomation' });

export default async function AdminAutomationFailuresPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['automation.read', 'notifications.read', 'operations.health.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Unified Automation & Delivery Failure Recovery',
        breadcrumbs: [{ label: 'Automation', href: '/admin/automation' }, { label: 'Failure Recovery' }],
        unavailableTitle: 'Failure Recovery Workspace Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to load failure queues.',
      },
      () => null,
    );
  }

  const items = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getUnifiedFailureWorkspaceForAdmin({
      caller: access.context,
      uow,
      correlationId: 'rsc-admin-failures',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Unified Automation & Delivery Failure Recovery',
      pageSubtitle:
        'Classified recovery queue separating retryable transient errors from unknown outcomes, expired reminders, and config faults.',
      breadcrumbs: [{ label: 'Automation', href: '/admin/automation' }, { label: 'Failure Recovery' }],
      unavailableTitle: 'Failure Recovery Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <AutomationFailureRecoveryClient
        initialItems={items}
        canManageRecovery={
          caller.permissions.includes('automation.manage') ||
          caller.permissions.includes('notifications.manage')
        }
      />
    ),
  );
}
