import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAiOperationsOverview } from '@/services/governance/ai-operations-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AiOperationsHubClient } from '@/components/admin/governance/ai-operations-hub-client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiOperationsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['ai_assistant.read', 'knowledge.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'AI & Knowledge Control Centre',
        breadcrumbs: [{ label: 'AI Control Centre' }],
        unavailableTitle: 'AI Control Centre Database Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to load Elite Care Assistant metrics.',
      },
      () => null,
    );
  }

  const overview = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getAiOperationsOverview({
      caller: access.context,
      env: getServerEnv(),
      uow,
      correlationId: 'rsc-admin-ai-overview',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'AI & Knowledge Control Centre',
      pageSubtitle:
        'Monitor Elite Care Assistant usage, knowledge grounding, token expenditure, and latency across approved hospital sources.',
      breadcrumbs: [{ label: 'AI Control Centre' }],
      unavailableTitle: 'AI Control Centre Unavailable',
      unavailableDescription: '',
    },
    () => <AiOperationsHubClient initialOverview={overview} />,
  );
}
