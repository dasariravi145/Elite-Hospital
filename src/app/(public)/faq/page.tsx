import type { Metadata } from 'next';
import { FaqPageView } from '@/components/pages/faq-page-view';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicFaqsLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'faq' });

export default async function FaqPage() {
  const faqs = await listPublicFaqsLive();
  return <FaqPageView faqs={faqs} />;
}
