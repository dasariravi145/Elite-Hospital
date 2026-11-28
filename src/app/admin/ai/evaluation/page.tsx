import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getEvaluationDashboardForAdmin } from '@/services/governance/ai-operations-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { EvaluationDashboardClient } from '@/components/admin/governance/prompts-and-evaluation-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiEvaluationPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['ai_assistant.read', 'knowledge.read', 'ai.evaluation.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'AI & RAG Quality Evaluation',
        breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Evaluations' }],
        unavailableTitle: 'Evaluation Dashboard Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to inspect evaluation datasets.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getEvaluationDashboardForAdmin({
      caller: access.context,
      uow,
      correlationId: 'rsc-admin-ai-evaluation',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'AI & RAG Quality Evaluation',
      pageSubtitle:
        'Compare proposed hospital safety/RAG quality targets against verified recorded evaluation runs.',
      breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Evaluations' }],
      unavailableTitle: 'Evaluation Dashboard Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <EvaluationDashboardClient
        initialData={data}
        canManageEvaluation={caller.permissions.includes('ai.evaluation.manage')}
      />
    ),
  );
}
