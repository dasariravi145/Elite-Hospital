import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { getAuthenticatedAdminContextFromServer } from '@/server/auth/session';
import { StaffLoginPortal } from '@/components/admin/staff-login-portal';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({ routeKey: 'adminLogin' });

export default async function AdminLoginPage({
  searchParams,
}: {
  readonly searchParams: Promise<{
    step?: string;
    mode?: string;
    reason?: string;
  }>;
}) {
  const { context, databaseConfigured } =
    await getAuthenticatedAdminContextFromServer();

  if (context) {
    redirect('/admin');
  }

  const sp = await searchParams;

  return (
    <StaffLoginPortal
      initialStep={sp.step}
      initialMode={sp.mode}
      initialReason={sp.reason}
      databaseConfigured={databaseConfigured}
    />
  );
}
