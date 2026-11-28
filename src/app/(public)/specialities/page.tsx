import type { Metadata } from 'next';
import { SpecialitiesDirectoryView } from '@/components/pages/specialities-directory-view';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicSpecialitiesLive } from '@/services/admin/public-content-invalidation-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'specialities' });

export default async function SpecialitiesPage() {
  const specialities = await listPublicSpecialitiesLive();
  return <SpecialitiesDirectoryView specialities={specialities} />;
}
