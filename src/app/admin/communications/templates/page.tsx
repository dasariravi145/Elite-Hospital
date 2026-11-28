import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listCommunicationTemplatesForAdmin } from '@/services/communications/communication-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { CommunicationTemplatesClient } from '@/components/admin/governance/communications-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminNotifications' });

export default async function AdminCommunicationTemplatesPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: [
      'notifications.read',
      'notifications.manage',
      'communications.templates.approve',
    ],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Approved EN/TE Communication Templates',
        breadcrumbs: [
          { label: 'Communications', href: '/admin/communications' },
          { label: 'Templates' },
        ],
        unavailableTitle: 'Templates Registry Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to manage communication templates.',
      },
      () => null,
    );
  }

  const templates = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listCommunicationTemplatesForAdmin({
      caller: access.context,
      uow,
      correlationId: 'rsc-admin-comm-templates',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Approved EN/TE Communication Templates',
      pageSubtitle:
        'Draft, preview with synthetic data, approve, and manage versioned hospital messaging templates.',
      breadcrumbs: [
        { label: 'Communications', href: '/admin/communications' },
        { label: 'Templates' },
      ],
      unavailableTitle: 'Templates Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <CommunicationTemplatesClient
        initialTemplates={templates}
        canDraftTemplates={caller.permissions.includes('notifications.manage')}
        canApproveTemplates={caller.permissions.includes('communications.templates.approve')}
      />
    ),
  );
}
