import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminAccessDenied' });

export default async function AdminAccessDeniedPage() {
  const access = await requireAdminPageAccess();
  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Administration Service Unavailable"
          description="Database storage is required for administrative session verification."
        />
      </div>
    );
  }

  if (access.status !== 'authorized') {
    return null;
  }

  return (
    <AdminApplicationShell
      context={access.context}
      pageTitle="Access Restricted"
      breadcrumbs={[{ label: 'Access Denied' }]}
    >
      <AdminAccessDenied />
    </AdminApplicationShell>
  );
}
