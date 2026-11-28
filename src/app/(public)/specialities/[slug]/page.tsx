import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublishedSpecialities } from '@/content/speciality-details';
import { buildSpecialityMetadata } from '@/lib/seo/metadata';
import { getPublicSpecialityBySlugLive } from '@/services/admin/public-content-invalidation-service';
import type { SpecialitySlug } from '@/types/hospital';
import { SpecialityDetailView } from '@/components/pages/speciality-detail-view';

export const revalidate = 300;
export const dynamicParams = true;

interface SpecialityDetailPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): Array<{ slug: string }> {
  return getPublishedSpecialities().map((speciality) => ({
    slug: speciality.slug,
  }));
}

export async function generateMetadata({
  params,
}: SpecialityDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getPublicSpecialityBySlugLive(slug as SpecialitySlug);
  if (!detail) {
    return {
      robots: { index: false, follow: false },
    };
  }
  return buildSpecialityMetadata(detail.record);
}

export default async function SpecialityDetailPage({
  params,
}: SpecialityDetailPageProps) {
  const { slug } = await params;
  const detail = await getPublicSpecialityBySlugLive(slug as SpecialitySlug);

  if (!detail) {
    notFound();
  }

  return (
    <SpecialityDetailView
      record={detail.record}
      consultants={detail.consultants}
    />
  );
}
