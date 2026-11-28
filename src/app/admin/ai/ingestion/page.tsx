import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getKnowledgeSyncAndJobsOverview } from '@/services/governance/knowledge-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { KnowledgeIngestionClient } from '@/components/admin/governance/knowledge-ingestion-client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiIngestionPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['knowledge.read', 'knowledge.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'RAG Ingestion & Vector Index Control',
        breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Ingestion & Index' }],
        unavailableTitle: 'Ingestion Monitor Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to monitor embedding jobs.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getKnowledgeSyncAndJobsOverview({
      caller: access.context,
      pagination: { limit: 25, offset: 0 },
      env: getServerEnv(),
      uow,
      correlationId: 'rsc-admin-kb-ingestion',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'RAG Ingestion & Vector Index Control',
      pageSubtitle:
        'Monitor persistent embedding jobs, retry limits, dimension compatibility, and controlled index activation.',
      breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Ingestion & Index' }],
      unavailableTitle: 'Ingestion Monitor Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <KnowledgeIngestionClient
        initialData={data}
        canManageKnowledge={caller.permissions.includes('knowledge.manage')}
        canManageSettings={caller.permissions.includes('settings.manage')}
      />
    ),
  );
}
