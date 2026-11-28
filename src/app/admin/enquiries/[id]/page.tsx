import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { requireAdminPageAccess } from '@/server/auth/admin-page-guard';
import { getEnquiryDetailForAdmin } from '@/services/admin/reception-enquiries-service';
import { renderGuardedAdminPage } from '@/components/admin/admin-page-frame';
import { EnquiryDetailWorkspace } from '@/components/admin/enquiries/enquiry-detail-workspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'adminEnquiryDetail',
});

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminEnquiryDetailPage(props: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const { id } = await props.params;
  if (!UUID_RE.test(id)) {
    notFound();
  }

  const access = await requireAdminPageAccess({
    requiredAnyPermissions: ['enquiries.read'],
  });

  if (access.status !== 'authorized') {
    return renderGuardedAdminPage(
      access,
      {
        pageTitle: 'Enquiry Dossier',
        breadcrumbs: [
          { label: 'Enquiries', href: '/admin/enquiries' },
          { label: 'Dossier' },
        ],
        unavailableTitle: 'Enquiry Detail Unavailable',
        unavailableDescription:
          'PostgreSQL database storage is required to load enquiry records.',
      },
      () => null,
    );
  }

  try {
    const data = await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return getEnquiryDetailForAdmin(
        {
          caller: access.context,
          enquiryId: id,
          correlationId: 'rsc-admin-enquiry-detail',
        },
        uow,
      );
    });

    return renderGuardedAdminPage(
      access,
      {
        pageTitle: `Enquiry ${data.enquiry.referenceCode}`,
        pageSubtitle:
          'Review non-medical enquiry correspondence, assign reception responsibility, and log verified follow-up responses.',
        breadcrumbs: [
          { label: 'Enquiries', href: '/admin/enquiries' },
          { label: data.enquiry.referenceCode },
        ],
        unavailableTitle: 'Enquiry Detail Unavailable',
        unavailableDescription: '',
      },
      (caller) => (
        <EnquiryDetailWorkspace
          caller={caller}
          initialEnquiry={data.enquiry}
          assignableStaff={data.assignableStaff}
        />
      ),
    );
  } catch {
    notFound();
  }
}
