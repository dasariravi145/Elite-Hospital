import type { Metadata } from 'next';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { listEnquiriesForAdmin } from '@/services/admin/reception-enquiries-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { EnquiriesDirectoryWorkspace } from '@/components/admin/enquiries/enquiries-directory-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminEnquiries' });

export default async function AdminEnquiriesPage() {
  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['enquiries.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Patient Enquiries Workspace',
        breadcrumbs: [{ label: 'Enquiries' }],
        unavailableTitle: 'Enquiries Workspace Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to view hospital enquiries.',
      },
      () => null,
    );
  }

  const initialData = await withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    return listEnquiriesForAdmin(
      {
        caller: access.context,
        limit: 20,
        offset: 0,
        correlationId: 'rsc-admin-enquiries',
      },
      uow,
    );
  });

  return renderGuardedAdminPage(
    access,
    {
      pageTitle: 'Patient Enquiries Workspace',
      pageSubtitle:
        'Review general, admission, insurance desk, and health checkup enquiries with masked directory listings.',
      breadcrumbs: [{ label: 'Enquiries' }],
      unavailableTitle: 'Enquiries Workspace Unavailable',
      unavailableDescription: '',
    },
    () => <EnquiriesDirectoryWorkspace initialData={initialData} />,
  );
}
