import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getRemindersDashboardForAdmin } from '@/services/governance/communications-dashboard-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { RemindersManagementClient } from '@/components/admin/governance/communications-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminNotifications' });

export default async function AdminCommunicationRemindersPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['notifications.read', 'notifications.manage'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Appointment Reminders Configuration (IST)',
        breadcrumbs: [
          { label: 'Communications', href: '/admin/communications' },
          { label: 'Reminders' },
        ],
        unavailableTitle: 'Reminders Workspace Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to manage scheduled appointment reminders.',
      },
      () => null,
    );
  }

  const data = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getRemindersDashboardForAdmin({
      caller: access.context,
      pagination: { limit: 25, offset: 0 },
      uow,
      correlationId: 'rsc-admin-comm-reminders',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Appointment Reminders Configuration (IST)',
      pageSubtitle:
        'Configure approved Asia/Kolkata reminder lead times and inspect scheduled, cancelled, and expired jobs.',
      breadcrumbs: [
        { label: 'Communications', href: '/admin/communications' },
        { label: 'Reminders' },
      ],
      unavailableTitle: 'Reminders Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <RemindersManagementClient
        initialSettings={data.settings}
        jobs={data.jobs}
        canManageReminders={caller.permissions.includes('notifications.manage')}
      />
    ),
  );
}
