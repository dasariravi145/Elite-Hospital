import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildHealthArticleMetadata } from '@/lib/seo/metadata';
import {
  getPublicHealthArticleBySlugLive,
  listPublicHealthArticlesLive,
} from '@/services/admin/public-cms-live-service';
import { HealthArticleDetailView } from '@/components/pages/health-article-detail-view';

export const revalidate = 300;

interface HealthArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const published = await listPublicHealthArticlesLive();
  return published.map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({
  params,
}: HealthArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getPublicHealthArticleBySlugLive(slug);
  return buildHealthArticleMetadata(detail?.article);
}

export default async function HealthArticlePage({ params }: HealthArticlePageProps) {
  const { slug } = await params;
  const detail = await getPublicHealthArticleBySlugLive(slug);

  if (!detail) {
    notFound();
  }

  return (
    <HealthArticleDetailView
      article={detail.article}
      relatedArticles={detail.relatedArticles}
    />
  );
}
