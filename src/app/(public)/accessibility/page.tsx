import type { Metadata } from 'next';
import { LegalDocumentLayout } from '@/components/legal/legal-document-layout';
import { buildLegalDocumentMetadata } from '@/lib/seo/metadata';
import { getPublicLegalDocumentLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getPublicLegalDocumentLive('accessibility');
  return buildLegalDocumentMetadata(doc, 'accessibility');
}

export default async function AccessibilityPage() {
  const doc = await getPublicLegalDocumentLive('accessibility');
  return (
    <LegalDocumentLayout
      document={doc}
      breadcrumbPath="/accessibility"
      breadcrumbLabelKey="accessibility"
    />
  );
}
