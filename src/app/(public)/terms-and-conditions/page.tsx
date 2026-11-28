import type { Metadata } from 'next';
import { LegalDocumentLayout } from '@/components/legal/legal-document-layout';
import { buildLegalDocumentMetadata } from '@/lib/seo/metadata';
import { getPublicLegalDocumentLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getPublicLegalDocumentLive('terms-and-conditions');
  return buildLegalDocumentMetadata(doc, 'termsConditions');
}

export default async function TermsAndConditionsPage() {
  const doc = await getPublicLegalDocumentLive('terms-and-conditions');
  return (
    <LegalDocumentLayout
      document={doc}
      breadcrumbPath="/terms-and-conditions"
      breadcrumbLabelKey="termsConditions"
    />
  );
}
