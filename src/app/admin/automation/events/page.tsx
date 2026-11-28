import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listOutboxEventsForAdminService } from '@/services/governance/automation-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AutomationOutboxEventsClient } from '@/components/admin/governance/automation-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAutomation' });

export default async function AdminAutomationEventsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['automation.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Transactional Outbox Events',
        breadcrumbs: [{ label: 'Automation', href: '/admin/automation' }, { label: 'Outbox Events' }],
        unavailableTitle: 'Outbox Events Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to inspect outbox events.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listOutboxEventsForAdminService({
      caller: access.context,
      pagination: { limit: 25, offset: 0 },
      uow,
      correlationId: 'rsc-admin-outbox-events',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Transactional Outbox Events',
      pageSubtitle:
        'Inspect authoritative business event dispatch status and trigger safe, revalidated retries on eligible failures.',
      breadcrumbs: [{ label: 'Automation', href: '/admin/automation' }, { label: 'Outbox Events' }],
      unavailableTitle: 'Outbox Events Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <AutomationOutboxEventsClient
        initialItems={data.items}
        initialTotalCount={data.totalCount}
        canManageAutomation={caller.permissions.includes('automation.manage')}
      />
    ),
  );
}
