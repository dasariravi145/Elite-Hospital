import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildConsultantMetadata } from '@/lib/seo/metadata';
import { getPublicConsultantDetailLive } from '@/services/admin/public-content-invalidation-service';
import { listPublishedConsultants } from '@/services/consultant-service';
import { ConsultantDetailView } from '@/components/pages/consultant-detail-view';

export const revalidate = 300;
export const dynamicParams = true;

interface DoctorDetailPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): Array<{ slug: string }> {
  return listPublishedConsultants().map((consultant) => ({
    slug: consultant.slug,
  }));
}

export async function generateMetadata({
  params,
}: DoctorDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getPublicConsultantDetailLive(slug);
  return buildConsultantMetadata(detail?.consultant);
}

export default async function DoctorDetailPage({ params }: DoctorDetailPageProps) {
  const { slug } = await params;
  const detail = await getPublicConsultantDetailLive(slug);

  if (!detail) {
    notFound();
  }

  return (
    <ConsultantDetailView
      consultant={detail.consultant}
      scheduleRules={detail.scheduleRules}
      scheduleExceptions={detail.scheduleExceptions}
      relatedConsultants={detail.relatedConsultants}
    />
  );
}
