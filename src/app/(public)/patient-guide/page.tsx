import type { Metadata } from 'next';
import { PatientGuidePageView } from '@/components/pages/patient-guide-view';
import { PublicAnnouncementsStrip } from '@/components/shared/public-announcements-strip';
import { StructuredCmsBlocksRenderer } from '@/components/shared/structured-cms-blocks-renderer';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import {
  getPublicCmsPageLive,
  listPublicAnnouncementsLive,
} from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'patientGuide' });

export default async function PatientGuidePage() {
  const [announcements, cmsPage] = await Promise.all([
    listPublicAnnouncementsLive('/patient-guide'),
    getPublicCmsPageLive('patient-guide'),
  ]);
  return (
    <>
      <PublicAnnouncementsStrip announcements={announcements} />
      <PatientGuidePageView />
      {cmsPage && cmsPage.blocks.length > 0 && (
        <div className="mx-auto max-w-content px-4 pb-12 sm:px-6 lg:px-8">
          <StructuredCmsBlocksRenderer blocks={cmsPage.blocks} />
        </div>
      )}
    </>
  );
}
