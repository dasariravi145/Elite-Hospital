import type { Metadata } from 'next';
import { HealthCheckupsPageView } from '@/components/pages/health-checkups-page-view';
import { PublicAnnouncementsStrip } from '@/components/shared/public-announcements-strip';
import { StructuredCmsBlocksRenderer } from '@/components/shared/structured-cms-blocks-renderer';
import { getPublishedHealthCheckupPackages } from '@/features/health-checkups/health-checkup-policy';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import {
  getPublicCmsPageLive,
  listPublicAnnouncementsLive,
} from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'healthCheckups' });

export default async function HealthCheckupsPage() {
  const [announcements, cmsPage] = await Promise.all([
    listPublicAnnouncementsLive('/health-checkups'),
    getPublicCmsPageLive('health-checkups'),
  ]);
  const approvedPackages = getPublishedHealthCheckupPackages();
  return (
    <>
      <PublicAnnouncementsStrip announcements={announcements} />
      <HealthCheckupsPageView approvedPackages={approvedPackages} />
      {cmsPage && cmsPage.blocks.length > 0 && (
        <div className="mx-auto max-w-content px-4 pb-12 sm:px-6 lg:px-8">
          <StructuredCmsBlocksRenderer blocks={cmsPage.blocks} />
        </div>
      )}
    </>
  );
}
