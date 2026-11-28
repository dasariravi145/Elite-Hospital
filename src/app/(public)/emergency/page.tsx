import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { EmergencyPageView } from '@/components/pages/emergency-page-view';

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'emergency' });

export default function EmergencyPage() {
  return <EmergencyPageView />;
}
