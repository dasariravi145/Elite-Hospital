import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listFeedbackForAdmin } from '@/services/governance/ai-operations-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { FeedbackTriageClient } from '@/components/admin/governance/feedback-and-settings-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAiAssistant' });

export default async function AdminAiFeedbackPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['ai.feedback.review', 'ai_assistant.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Assistant Response Feedback Triage',
        breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Feedback' }],
        unavailableTitle: 'Feedback Queue Unavailable',
        unavailableDescription: 'PostgreSQL storage is required to load anonymised response feedback.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listFeedbackForAdmin({
      caller: access.context,
      uow,
      correlationId: 'rsc-admin-ai-feedback',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Assistant Response Feedback Triage',
      pageSubtitle:
        'Review non-PII response ratings and create hospital CMS correction tasks without altering knowledge directly.',
      breadcrumbs: [{ label: 'AI Control Centre', href: '/admin/ai' }, { label: 'Feedback' }],
      unavailableTitle: 'Feedback Queue Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <FeedbackTriageClient
        initialData={data}
        canReviewFeedback={caller.permissions.includes('ai.feedback.review')}
      />
    ),
  );
}
