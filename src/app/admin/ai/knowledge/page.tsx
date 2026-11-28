import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listKnowledgeSourcesForAdmin } from '@/services/governance/knowledge-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { KnowledgeRegistryClient } from '@/components/admin/governance/knowledge-registry-and-detail-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiKnowledgePage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['knowledge.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Hospital Knowledge Base Registry',
        breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Knowledge Base' }],
        unavailableTitle: 'Knowledge Registry Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to load approved knowledge sources.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listKnowledgeSourcesForAdmin({
      caller: access.context,
      pagination: { limit: 20, offset: 0 },
      uow,
      correlationId: 'rsc-admin-kb-list',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Hospital Knowledge Base Registry',
      pageSubtitle:
        'Inspect approved CMS knowledge eligibility, indexed revisions, chunk counts, and trigger verified re-indexing.',
      breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Knowledge Base' }],
      unavailableTitle: 'Knowledge Registry Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <KnowledgeRegistryClient
        initialData={data}
        canManageKnowledge={caller.permissions.includes('knowledge.manage')}
      />
    ),
  );
}
