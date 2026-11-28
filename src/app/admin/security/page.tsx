import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listActiveSessionsForStaff } from '@/services/admin/staff-authentication-service';
import { AccountSecurityWorkspace } from '@/components/admin/account-security-workspace';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminSecurity' });

export default async function AdminSecurityPage() {
  const access = await requireAdminPageAccess();
  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Account Security Unavailable"
          description="Database storage is required for account password, MFA, and session management."
        />
      </div>
    );
  }

  if (access.status !== 'authorized') {
    return null;
  }

  const securityData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const repos = uow.getReadRepositories();
    const [sessions, remainingCodes, audits] = await Promise.all([
      listActiveSessionsForStaff(
        {
          caller: access.context,
          targetStaffId: access.context.staff.id,
          correlationId: 'rsc-security-sessions',
        },
        uow,
      ),
      repos.staffMfa.countRemainingRecoveryCodes(access.context.staff.id),
      repos.auditEvents.listByResource('staff_account', access.context.staff.id, {
        limit: 8,
        offset: 0,
      }),
    ]);

    return {
      sessions,
      remainingCodes,
      audits: audits.map((a) => ({
        id: a.id,
        action: a.action,
        outcome: a.outcome,
        createdAtIso: a.createdAt.toISOString(),
      })),
    };
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Account Security & MFA"
      pageSubtitle="Manage your staff passphrase, authenticator MFA configuration, single-use recovery codes, and recent security activity."
      breadcrumbs={[{ label: 'Account Security' }]}
    >
      <AccountSecurityWorkspace
        context={access.context}
        activeSessions={securityData.sessions}
        remainingRecoveryCodes={securityData.remainingCodes}
        recentSecurityEvents={securityData.audits}
      />
    </AdminApplicationShell>
  );
}
