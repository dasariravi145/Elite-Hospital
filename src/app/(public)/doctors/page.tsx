import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicConsultantsLive } from '@/services/admin/public-content-invalidation-service';
import { DoctorsDirectoryView } from '@/components/pages/doctors-directory-view';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'doctors' });

export default async function DoctorsPage() {
  const { consultants, scheduleRules } = await listPublicConsultantsLive();

  return (
    <DoctorsDirectoryView
      initialConsultants={consultants}
      scheduleRules={scheduleRules}
    />
  );
}
