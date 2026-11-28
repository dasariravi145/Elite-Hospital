import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { DomainError } from '@/domain/errors';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getConsultantDossierForAdmin } from '@/services/admin/consultant-governance-service';
import { listConsultantSchedulesAndRulesForAdmin } from '@/services/admin/schedule-governance-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { ConsultantScheduleEditorWorkspace } from '@/components/admin/schedules/consultant-schedule-editor-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminConsultantSchedule' });

export default async function AdminConsultantSchedulePage({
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
        pageTitle: 'Consultant OPD Schedule',
        breadcrumbs: [{ label: 'Consultants', href: '/admin/consultants' }, { label: 'OPD Schedule' }],
        unavailableTitle: 'Consultant Schedule Unavailable',
        unavailableDescription: 'PostgreSQL database connectivity is required to inspect OPD schedules.',
      },
      () => null,
    );
  }

  let data;
  try {
    data = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      const [dossier, scheduleData] = await Promise.all([
        getConsultantDossierForAdmin(
          { caller: access.context, consultantId: id, correlationId: 'rsc-consultant-sched-dossier' },
          uow,
        ),
        listConsultantSchedulesAndRulesForAdmin(
          { caller: access.context, consultantId: id, correlationId: 'rsc-consultant-sched' },
          uow,
        ),
      ]);
      return { dossier, scheduleData };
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
      pageTitle: `OPD Schedule: ${data.dossier.displayName}`,
      pageSubtitle:
        'Recurring Monday–Saturday schedules, exact-slot vs session-based capacity rules, and date exceptions in IST.',
      breadcrumbs: [
        { label: 'Consultants', href: '/admin/consultants' },
        { label: data.dossier.displayName, href: `/admin/consultants/${id}` },
        { label: 'OPD Schedule' },
      ],
      unavailableTitle: 'Consultant Schedule Unavailable',
      unavailableDescription: '',
    },
    (caller) => (
      <ConsultantScheduleEditorWorkspace
        context={caller}
        dossier={data.dossier}
        initialSchedules={data.scheduleData.schedules}
        initialCapacityRules={data.scheduleData.capacityRules}
        initialExceptions={data.scheduleData.exceptions}
      />
    ),
  );
}
