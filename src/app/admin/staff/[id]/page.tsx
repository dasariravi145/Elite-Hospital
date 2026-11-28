import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { isDomainError } from '@/domain/errors';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getStaffAccountDetailForAdmin } from '@/services/admin/staff-lifecycle-service';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';
import { StaffDetailWorkspace } from '@/components/admin/staff-detail-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminStaffDetail' });

export default async function AdminStaffDetailPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['staff.read'],
  });

  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Staff Detail Unavailable"
          description="PostgreSQL database storage is required to load staff account details."
        />
      </div>
    );
  }

  if (access.status === 'forbidden') {
    return (
      <AdminApplicationShell
        context={access.context}
        pageTitle="Staff Account Detail"
        breadcrumbs={[
          { label: 'Staff Management', href: '/admin/staff' },
          { label: 'Detail' },
        ]}
      >
        <AdminAccessDenied />
      </AdminApplicationShell>
    );
  }

  let detail;
  try {
    detail = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return getStaffAccountDetailForAdmin(
        {
          caller: access.context,
          targetStaffId: parsedId.data,
          correlationId: 'rsc-staff-detail',
        },
        uow,
      );
    });
  } catch (err) {
    if (isDomainError(err) && err.code === 'RESOURCE_NOT_FOUND') {
      notFound();
    }
    throw err;
  }

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle={detail.account.fullName}
      pageSubtitle="Staff lifecycle governance, approved roles, active sessions, and sanitised audit history."
      breadcrumbs={[
        { label: 'Staff Management', href: '/admin/staff' },
        { label: detail.account.fullName },
      ]}
    >
      <StaffDetailWorkspace caller={access.context} initialDetail={detail} />
    </AdminApplicationShell>
  );
}
