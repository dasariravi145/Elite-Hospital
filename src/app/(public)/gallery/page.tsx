import type { Metadata } from 'next';
import { EditorialGalleryView } from '@/components/pages/gallery-page-view';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicGalleryAssetsLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'gallery' });

export default async function GalleryPage() {
  const assets = await listPublicGalleryAssetsLive();
  return <EditorialGalleryView assets={assets} />;
}
