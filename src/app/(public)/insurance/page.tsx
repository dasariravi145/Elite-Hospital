import type { Metadata } from 'next';
import { InsurancePageView } from '@/components/pages/insurance-page-view';
import { PublicAnnouncementsStrip } from '@/components/shared/public-announcements-strip';
import { StructuredCmsBlocksRenderer } from '@/components/shared/structured-cms-blocks-renderer';
import { INSURANCE_PROVIDERS_REPOSITORY } from '@/content/insurance';
import { getPublishedInsuranceProviders } from '@/features/public/publication-policies';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import {
  getPublicCmsPageLive,
  listPublicAnnouncementsLive,
} from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'insurance' });

export default async function InsurancePage() {
  const [announcements, cmsPage] = await Promise.all([
    listPublicAnnouncementsLive('/insurance'),
    getPublicCmsPageLive('insurance'),
  ]);
  const approvedProviders = getPublishedInsuranceProviders(INSURANCE_PROVIDERS_REPOSITORY);
  return (
    <>
      <PublicAnnouncementsStrip announcements={announcements} />
      <InsurancePageView approvedProviders={approvedProviders} />
      {cmsPage && cmsPage.blocks.length > 0 && (
        <div className="mx-auto max-w-content px-4 pb-12 sm:px-6 lg:px-8">
          <StructuredCmsBlocksRenderer blocks={cmsPage.blocks} />
        </div>
      )}
    </>
  );
}
