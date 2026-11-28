import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDataUnavailableState } from '@/components/admin/admin-data-unavailable';
import { StaffProfileWorkspace } from '@/components/admin/staff-profile-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminProfile' });

export default async function AdminProfilePage() {
  const access = await requireAdminPageAccess();
  if (access.status === 'database_unavailable') {
    return (
      <div className="px-4 py-12">
        <AdminDataUnavailableState
          title="Profile Unavailable"
          description="Database storage is required to inspect or update staff profile details."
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
      pageTitle="My Staff Profile"
      pageSubtitle="Manage your approved display details and preferred workspace language."
      breadcrumbs={[{ label: 'My Profile' }]}
    >
      <StaffProfileWorkspace context={access.context} />
    </AdminApplicationShell>
  );
}
