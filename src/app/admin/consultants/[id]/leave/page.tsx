import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { DomainError } from '@/domain/errors';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import {
  getConsultantDossierForAdmin,
  listConsultantsForAdmin,
} from '@/services/admin/consultant-governance-service';
import { listLeaveRequestsForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { LeaveRequestsWorkspace } from '@/components/admin/schedules/schedule-operations-workspaces';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminConsultantLeave' });

export default async function AdminConsultantLeavePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['schedules.read', 'schedules.manage', 'schedules.request_leave'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Consultant Leave Requests',
        breadcrumbs: [{ label: 'Consultants', href: '/admin/consultants' }, { label: 'Leave' }],
        unavailableTitle: 'Consultant Leave Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to manage consultant leave.',
      },
      () => null,
    );
  }

  let data;
  try {
    data = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      const [dossier, leaves, directory] = await Promise.all([
        getConsultantDossierForAdmin(
          { caller: access.context, consultantId: id, correlationId: 'rsc-consultant-leave-dossier' },
          uow,
        ),
        listLeaveRequestsForAdmin(
          { caller: access.context, consultantId: id, correlationId: 'rsc-consultant-leave' },
          uow,
        ),
        listConsultantsForAdmin(
          { caller: access.context, limit: 50, offset: 0, correlationId: 'rsc-consultant-leave-list' },
          uow,
        ),
      ]);
      return { dossier, leaves, consultants: directory.items };
    });
  } catch (err) {
    if (err instanceof DomainError && err.code === 'RESOURCE_NOT_FOUND') {
      notFound();
    }
    throw err;
  }

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: `Leave Management: ${data.dossier.displayName}`,
      pageSubtitle: 'Submit planned or emergency leave and review confirmed booking impacts.',
      breadcrumbs: [
        { label: 'Consultants', href: '/admin/consultants' },
        { label: data.dossier.displayName, href: `/admin/consultants/${id}` },
        { label: 'Leave' },
      ],
      unavailableTitle: 'Consultant Leave Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <LeaveRequestsWorkspace
        context={caller}
        consultants={data.consultants}
        initialLeaves={data.leaves}
        fixedConsultantId={id}
      />
    ),
  );
}
