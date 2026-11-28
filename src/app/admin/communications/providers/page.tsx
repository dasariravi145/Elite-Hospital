import type { Metadata } from 'next';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { createCommunicationProviderRegistry } from '@/services/communications/communication-providers';
import { getProviderCapabilitiesSummaryForAdmin } from '@/services/governance/communications-dashboard-admin-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ProvidersHealthClient } from '@/components/admin/governance/communications-hub-clients';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminNotifications' });

export default async function AdminCommunicationProvidersPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: [
      'notifications.read',
      'automation.read',
      'operations.health.read',
      'settings.read',
    ],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'AI, Automation & Communication Provider Capabilities',
        breadcrumbs: [
          { label: 'Communications', href: '/admin/communications' },
          { label: 'Providers' },
        ],
        unavailableTitle: 'Provider Status Unavailable',
        unavailableDescription:
          'PostgreSQL storage is required to inspect provider readiness checks.',
      },
      () => null,
    );
  }

  const env = getServerEnv();
  const providers = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return getProviderCapabilitiesSummaryForAdmin({
      caller: access.context,
      env,
      uow,
      providers: createCommunicationProviderRegistry(env),
      correlationId: 'rsc-admin-providers',
    });
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'AI, Automation & Communication Provider Capabilities',
      pageSubtitle:
        'Non-secret operational readiness across Gemini, pgvector, n8n, WhatsApp Cloud API, Resend Email, and Indian DLT SMS.',
      breadcrumbs: [
        { label: 'Communications', href: '/admin/communications' },
        { label: 'Providers' },
      ],
      unavailableTitle: 'Provider Status Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ProvidersHealthClient
        initialProviders={providers}
        canCheckReadiness={
          caller.permissions.includes('settings.manage') &&
          caller.permissions.includes('operations.health.read')
        }
      />
    ),
  );
}
