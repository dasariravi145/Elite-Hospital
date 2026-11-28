import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listPromptVersionsForAdmin } from '@/services/governance/ai-operations-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { PromptsGovernanceClient } from '@/components/admin/governance/prompts-and-evaluation-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiPromptsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['ai_assistant.read', 'ai.prompts.review', 'ai.prompts.activate'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Assistant Prompt Version Governance',
        breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Prompt Versions' }],
        unavailableTitle: 'Prompt Registry Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to manage prompt versions.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listPromptVersionsForAdmin({
      caller: access.context,
      uow,
      correlationId: 'rsc-admin-ai-prompts',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Assistant Prompt Version Governance',
      pageSubtitle:
        'Draft, peer-review, activate, and roll back approved tone/grounding instructions with immutable medical safety separation.',
      breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Prompt Versions' }],
      unavailableTitle: 'Prompt Registry Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <PromptsGovernanceClient
        initialVersions={data.versions}
        safetyPolicies={data.safetyPolicies}
        canReviewPrompts={caller.permissions.includes('ai.prompts.review')}
        canActivatePrompts={caller.permissions.includes('ai.prompts.activate')}
      />
    ),
  );
}
