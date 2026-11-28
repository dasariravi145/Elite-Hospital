import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicTreatmentsLive } from '@/services/admin/public-cms-live-service';
import { TreatmentsDirectoryView } from '@/components/pages/treatments-directory-view';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'treatments' });

export default async function TreatmentsPage() {
  const publishedTreatments = await listPublicTreatmentsLive();
  return <TreatmentsDirectoryView initialTreatments={publishedTreatments} />;
}
