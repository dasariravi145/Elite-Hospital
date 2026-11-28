import type { Metadata } from 'next';
import { FacilitiesPageView } from '@/components/pages/facilities-page-view';
import { PublicAnnouncementsStrip } from '@/components/shared/public-announcements-strip';
import { StructuredCmsBlocksRenderer } from '@/components/shared/structured-cms-blocks-renderer';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import {
  getPublicCmsPageLive,
  listPublicAnnouncementsLive,
} from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'facilities' });

export default async function FacilitiesPage() {
  const [announcements, cmsPage] = await Promise.all([
    listPublicAnnouncementsLive('/facilities'),
    getPublicCmsPageLive('facilities'),
  ]);

  return (
    <>
      <PublicAnnouncementsStrip announcements={announcements} />
      <FacilitiesPageView />
      {cmsPage && cmsPage.blocks.length > 0 && (
        <div className="mx-auto max-w-content px-4 pb-12 sm:px-6 lg:px-8">
          <StructuredCmsBlocksRenderer blocks={cmsPage.blocks} />
        </div>
      )}
    </>
  );
}
