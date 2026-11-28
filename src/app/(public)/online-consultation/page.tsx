import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublishedConsultants } from '@/services/consultant-service';
import { OnlineConsultationPageView } from '@/components/pages/online-consultation-view';

export function generateMetadata(): Metadata {
  return buildRouteMetadata({ routeKey: 'onlineConsultation' });
}

export default function OnlineConsultationPage() {
  const eligibleConsultants = listPublishedConsultants().filter(
    (consultant) => consultant.onlineConsultationEligible,
  );

  return <OnlineConsultationPageView eligibleConsultants={eligibleConsultants} />;
}
