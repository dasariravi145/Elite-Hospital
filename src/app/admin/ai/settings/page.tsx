import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getAssistantSettingsForAdmin } from '@/services/governance/ai-operations-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { AssistantSettingsClient } from '@/components/admin/governance/feedback-and-settings-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiSettingsPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['ai_assistant.read', 'ai_assistant.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Elite Care Assistant Settings',
        breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Assistant Settings' }],
        unavailableTitle: 'Assistant Settings Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to manage assistant settings.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getAssistantSettingsForAdmin({
      caller: access.context,
      uow,
      correlationId: 'rsc-admin-ai-settings',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Elite Care Assistant Settings',
      pageSubtitle:
        'Configure bounded bilingual messages, context/response limits, and deterministic vs. grounded operation modes.',
      breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Assistant Settings' }],
      unavailableTitle: 'Assistant Settings Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <AssistantSettingsClient
        initialSettings={data.settings}
        safetyPolicies={data.safetyPolicies}
        canManageSettings={caller.permissions.includes('ai_assistant.manage')}
      />
    ),
  );
}
