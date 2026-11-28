import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listRolesAndPermissionsMatrix } from '@/services/admin/admin-operations-service';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';
import { RoleMatrixWorkspace } from '@/components/admin/role-matrix-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminRoles' });

export default async function AdminRolesPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['roles.read'],
  });

  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Role Matrix Unavailable"
          description="PostgreSQL database storage is required to load role and permission policies."
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle="Roles & Permissions"
        breadcrumbs={[{ label: 'Roles & Permissions' }]}
      >
        <AdminAccessDenied />
      </AdminApplicationShell>
    );
  }

  const matrix = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listRolesAndPermissionsMatrix(
      { caller: access.context, correlationId: 'rsc-roles-matrix' },
      uow,
    );
  });

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Roles & Permission Matrix"
      pageSubtitle="Inspect least-privilege operational role scopes, MFA rules, and qualification governance gates."
      breadcrumbs={[{ label: 'Roles & Permissions' }]}
    >
      <RoleMatrixWorkspace
        roles={matrix.roles}
        permissionsCatalog={matrix.permissionsCatalog}
      />
    </AdminApplicationShell>
  );
}
