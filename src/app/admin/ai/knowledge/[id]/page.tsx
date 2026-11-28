import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getKnowledgeSourceDetailForAdmin } from '@/services/governance/knowledge-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { KnowledgeSourceDetailClient } from '@/components/admin/governance/knowledge-registry-and-detail-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiKnowledgeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['knowledge.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Knowledge Source Inspection',
        breadcrumbs: [
          { label: 'AI Control Centre', href: '/admin/ai' },
          { label: 'Knowledge Base', href: '/admin/ai/knowledge' },
          { label: 'Source Detail' },
        ],
        unavailableTitle: 'Knowledge Source Detail Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to inspect this knowledge record.',
      },
      () => null,
    );
  }

  const detail = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getKnowledgeSourceDetailForAdmin({
      caller: access.context,
      sourceId: id,
      env: getServerEnv(),
      uow,
      correlationId: 'rsc-admin-kb-detail',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: detail.source.title.en,
      pageSubtitle:
        'Read-only chunk, revision, embedding compatibility, and CMS provenance inspector.',
      breadcrumbs: [
        { label: 'AI Control Centre', href: '/admin/ai' },
        { label: 'Knowledge Base', href: '/admin/ai/knowledge' },
        { label: detail.source.sourceKey },
      ],
      unavailableTitle: 'Knowledge Detail Unavailable',
      unavailableDescription: '',
    },
    () => <KnowledgeSourceDetailClient detail={detail} />,
  );
}
