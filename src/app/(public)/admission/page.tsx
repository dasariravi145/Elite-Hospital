import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { AdmissionPageView } from '@/components/pages/admission-page-view';

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'admission' });

export default function AdmissionPage() {
  return <AdmissionPageView />;
}
