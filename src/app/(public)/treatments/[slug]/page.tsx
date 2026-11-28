import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildTreatmentMetadata } from '@/lib/seo/metadata';
import {
  getPublicTreatmentDetailLive,
  listPublicTreatmentsLive,
} from '@/services/admin/public-cms-live-service';
import { listPublicConsultantsLive } from '@/services/admin/public-content-invalidation-service';
import { getVerifiedConsultantsForTreatment } from '@/services/treatment-service';
import { TreatmentDetailView } from '@/components/pages/treatment-detail-view';

export const revalidate = 300;

interface TreatmentDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const published = await listPublicTreatmentsLive();
  return published.map((treatment) => ({
    slug: treatment.slug,
  }));
}

export async function generateMetadata({
  params,
}: TreatmentDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getPublicTreatmentDetailLive(slug);
  return buildTreatmentMetadata(detail?.treatment);
}

export default async function TreatmentDetailPage({
  params,
}: TreatmentDetailPageProps) {
  const { slug } = await params;
  const detail = await getPublicTreatmentDetailLive(slug);

  if (!detail) {
    notFound();
  }

  const { consultants } = await listPublicConsultantsLive();
  const idSet = new Set(detail.treatment.relatedConsultantIds);
  const liveConsultants =
    idSet.size > 0
      ? consultants.filter((doc) => idSet.has(doc.id))
      : getVerifiedConsultantsForTreatment(detail.treatment);

  return (
    <TreatmentDetailView
      treatment={detail.treatment}
      relatedTreatments={detail.relatedTreatments}
      verifiedConsultants={liveConsultants}
    />
  );
}
