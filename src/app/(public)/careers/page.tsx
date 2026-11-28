import type { Metadata } from 'next';
import { CareersPageView } from '@/components/pages/careers-view';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicCareerOpeningsLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'careers' });

export default async function CareersPage() {
  const vacancies = await listPublicCareerOpeningsLive();
  return <CareersPageView vacancies={vacancies} />;
}
