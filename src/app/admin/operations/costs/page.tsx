import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getFinOpsCostReportForAdmin } from '@/services/governance/finops-health-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { FinOpsCostsAndBudgetsClient } from '@/components/admin/governance/finops-and-health-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminOperationsCosts' });

export default async function AdminOperationsCostsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['operations.costs.read', 'operations.budgets.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Centralised FinOps & INR Budget Controls',
        breadcrumbs: [{ label: 'FinOps & Budgets' }],
        unavailableTitle: 'FinOps Workspace Database Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to load expenditure and budget policies.',
      },
      () => null,
    );
  }

  const report = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getFinOpsCostReportForAdmin({
      caller: access.context,
      env: getServerEnv(),
      uow,
      correlationId: 'rsc-admin-ops-costs',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Centralised FinOps & INR Budget Controls',
      pageSubtitle:
        'Consolidated AI, embedding, WhatsApp, email, SMS, and n8n usage monitoring with threshold and hard-ceiling controls.',
      breadcrumbs: [{ label: 'FinOps & Budgets' }],
      unavailableTitle: 'FinOps Dashboard Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <FinOpsCostsAndBudgetsClient
        initialReport={report}
        canManageBudgets={caller.permissions.includes('operations.budgets.manage')}
      />
    ),
  );
}
