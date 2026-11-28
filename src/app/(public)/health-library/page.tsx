import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicHealthArticlesLive } from '@/services/admin/public-cms-live-service';
import { HealthLibraryPageView } from '@/components/pages/health-library-view';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'healthLibrary' });

export default async function HealthLibraryPage() {
  const approvedArticles = await listPublicHealthArticlesLive();
  return <HealthLibraryPageView approvedArticles={approvedArticles} />;
}
