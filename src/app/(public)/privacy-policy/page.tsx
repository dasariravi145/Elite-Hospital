import type { Metadata } from 'next';
import { LegalDocumentLayout } from '@/components/legal/legal-document-layout';
import { buildLegalDocumentMetadata } from '@/lib/seo/metadata';
import { getPublicLegalDocumentLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getPublicLegalDocumentLive('privacy-policy');
  return buildLegalDocumentMetadata(doc, 'privacyPolicy');
}

export default async function PrivacyPolicyPage() {
  const doc = await getPublicLegalDocumentLive('privacy-policy');
  return (
    <LegalDocumentLayout
      document={doc}
      breadcrumbPath="/privacy-policy"
      breadcrumbLabelKey="privacyPolicy"
      showConsentPreview
    />
  );
}
