import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { getPermittedAdminNavigation } from '@/config/admin-navigation';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { LanguageProvider } from '@/hooks/use-language';
import { CmsHealthArticleEditorWorkspace } from '@/components/admin/cms/cms-health-library-workspace';
import { CmsMediaLibraryWorkspace } from '@/components/admin/cms/cms-media-and-gallery-workspace';
import {
  CmsApprovalsAndFactsWorkspace,
  CmsOverviewWorkspace,
} from '@/components/admin/cms/cms-overview-and-approvals-workspace';
import { CmsStructuredPageEditorWorkspace } from '@/components/admin/cms/cms-pages-and-editor-workspace';
import { CmsLegalDocumentsWorkspace } from '@/components/admin/cms/cms-reviews-careers-legal-workspace';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const BASE_STAFF_CTX: AuthenticatedStaffContext = {
  sessionId: 'sess-cms-1',
  staff: {
    id: 'staff-cms-1',
    fullName: 'Padma Editorial Manager',
    normalizedLoginIdentifier: 'padma@elitehospital.example',
    workEmail: 'padma@elitehospital.example',
    workPhoneE164: '+917799810077',
    accountStatus: 'ACTIVE',
    mfaRequired: true,
    mfaEnrolled: true,
    linkedConsultantId: null,
    preferredLocale: 'en',
    lastLoginAtIso: null,
    passwordChangedAtIso: null,
  },
  roles: ['HOSPITAL_ADMIN'],
  permissions: [
    'content.read',
    'content.create',
    'content.update',
    'content.review',
    'content.publish',
    'medical_content.review',
    'legal_content.review',
    'legal_content.publish',
    'media.manage',
    'seo.manage',
    'facts.verify',
  ],
  session: {
    assuranceLevel: 'AAL2',
    mfaVerified: true,
    createdAtIso: '2026-11-26T00:00:00.000Z',
    lastActivityAtIso: '2026-11-26T00:10:00.000Z',
    lastAuthenticatedAtIso: '2026-11-26T00:00:00.000Z',
    idleExpiresAtIso: '2026-11-26T00:40:00.000Z',
    absoluteExpiresAtIso: '2026-11-26T08:00:00.000Z',
  },
};

describe('Enterprise Hospital CMS Workspaces SSR, Navigation & Bilingual Rendering', () => {
  it('exposes implemented CMS routes by role while excluding future AI assistant routes', () => {
    const adminNav = getPermittedAdminNavigation(BASE_STAFF_CTX.permissions).flatMap((g) =>
      g.items.map((i) => i.href),
    );
    expect(adminNav).toContain('/admin/content');
    expect(adminNav).toContain('/admin/media');
    expect(adminNav).toContain('/admin/gallery');
    expect(adminNav).toContain('/admin/health-library');
    expect(adminNav).toContain('/admin/legal');
    expect(adminNav).not.toContain('/admin/ai-assistant');
    expect(adminNav).not.toContain('/admin/notifications');

    const legalOnlyNav = getPermittedAdminNavigation([
      'legal_content.review',
      'legal_content.publish',
      'audit.read',
    ]).flatMap((g) => g.items.map((i) => i.href));
    expect(legalOnlyNav).toContain('/admin/legal');
    expect(legalOnlyNav).not.toContain('/admin/content');
    expect(legalOnlyNav).not.toContain('/admin/media');
  });

  it('renders CMS overview, honest R2 storage-unavailable banner, Telugu copy, facts registry, page editor preview & legal acknowledgements count', () => {
    const overviewEn = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <CmsOverviewWorkspace
          context={BASE_STAFF_CTX}
          metrics={{
            publishedPages: 2,
            draftItems: 3,
            awaitingEditorialReview: 1,
            awaitingClinicalReview: 1,
            awaitingLegalReview: 1,
            scheduledPublications: 0,
            publishedHealthArticles: 4,
            approvedMediaAssets: 6,
            pendingTranslationReviews: 2,
            reverificationDueCount: 1,
            storageProviderStatus: 'storage_unavailable',
            scheduledPublicationWorkerActive: false,
            recentlyUpdated: [],
          }}
        />
      </LanguageProvider>,
    );
    expect(overviewEn).toContain('Website &amp; Content Governance CMS');
    expect(overviewEn).toContain('Media Storage Status: Unavailable');
    expect(overviewEn).toContain('Cloudflare R2 media storage credentials are not provisioned');

    const overviewTe = renderToStaticMarkup(
      <LanguageProvider initialLocale="te">
        <CmsOverviewWorkspace
          context={BASE_STAFF_CTX}
          metrics={{
            publishedPages: 0,
            draftItems: 0,
            awaitingEditorialReview: 0,
            awaitingClinicalReview: 0,
            awaitingLegalReview: 0,
            scheduledPublications: 0,
            publishedHealthArticles: 0,
            approvedMediaAssets: 0,
            pendingTranslationReviews: 0,
            reverificationDueCount: 0,
            storageProviderStatus: 'storage_unavailable',
            scheduledPublicationWorkerActive: false,
            recentlyUpdated: [],
          }}
        />
      </LanguageProvider>,
    );
    expect(overviewTe).toContain('వెబ్‌సైట్ &amp; కంటెంట్ నిర్వహణ వ్యవస్థ');

    const mediaHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <CmsMediaLibraryWorkspace
          context={BASE_STAFF_CTX}
          initialAssets={[]}
          r2Configured={false}
        />
      </LanguageProvider>,
    );
    expect(mediaHtml).toContain('Cloudflare R2 Storage Unavailable');

    const editorHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <CmsStructuredPageEditorWorkspace
          context={BASE_STAFF_CTX}
          initialPage={{
            id: 'page-1',
            pageKey: 'about',
            slug: '/about',
            title: { en: 'About Hospital Draft', te: 'ఆసుపత్రి' },
            summary: null,
            status: 'DRAFT',
            requiresClinicalReview: true,
            clinicalReviewStatus: 'pending',
            clinicalReviewedByStaffId: null,
            clinicalReviewedAt: null,
            translationStatus: 'complete',
            draftBlocks: [
              {
                id: 'b1',
                type: 'paragraph',
                order: 0,
                isVisible: true,
                title: { en: 'Campus Draft Block', te: '' },
                body: { en: 'Tirupati campus guidance.', te: '' },
              },
            ],
            publishedBlocks: null,
            draftPayload: {},
            publishedPayload: null,
            scheduledPublishAt: null,
            publishedAt: null,
            reverificationDueAt: null,
            lastEditedByStaffId: BASE_STAFF_CTX.staff.id,
            lastApprovedByStaffId: null,
            currentRevisionNumber: 1,
            knowledgeEligible: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            version: 1,
          }}
          initialRevisions={[]}
          initialApprovals={[]}
          activeHref="/admin/content/about"
        />
      </LanguageProvider>,
    );
    expect(editorHtml).toContain('Unpublished Draft Preview (No Public Mutation)');
    expect(editorHtml).toContain('Campus Draft Block');

    const legalHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <CmsLegalDocumentsWorkspace
          context={BASE_STAFF_CTX}
          initialLegalDocs={[
            {
              id: 'leg-1',
              legalDocumentVersionId: 'ver-1',
              documentType: 'privacy-policy',
              versionTag: 'v1.0-approved',
              title: { en: 'Privacy Policy', te: 'గోప్యతా విధానం' },
              subtitle: { en: 'Approved privacy terms', te: '' },
              sections: [],
              legalReviewStatus: 'approved',
              reviewedByStaffId: null,
              approvedByStaffId: null,
              effectiveAt: null,
              status: 'PUBLISHED',
              acknowledgedPatientCount: 42,
              updatedAt: new Date(),
              version: 1,
            },
          ]}
        />
      </LanguageProvider>,
    );
    expect(legalHtml).toContain('Preserved Patient Privacy Acknowledgements');
    expect(legalHtml).toContain('42');

    const factsHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <CmsApprovalsAndFactsWorkspace
          context={BASE_STAFF_CTX}
          initialFacts={[
            {
              id: 'fact-1',
              factKey: 'total_hospital_beds',
              category: 'capacity',
              label: { en: 'Total Beds', te: 'మొత్తం పడకలు' },
              value: { en: '100', te: '100' },
              sourceReference: 'Hospital Launch Brief',
              verificationStatus: 'provisional',
              verifiedByStaffId: null,
              verifiedAt: null,
              reverificationDueAt: null,
              isPubliclyVisible: true,
              updatedAt: new Date(),
              version: 1,
            },
          ]}
          pendingPages={[]}
          pendingTreatments={[]}
          pendingArticles={[]}
          pendingLegalDocs={[]}
        />
      </LanguageProvider>,
    );
    expect(factsHtml).toContain('total_hospital_beds');
    expect(factsHtml).toContain('Verify Fact');

    const hlHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <CmsHealthArticleEditorWorkspace context={BASE_STAFF_CTX} />
      </LanguageProvider>,
    );
    expect(hlHtml).toContain('Author Health Library Article');
  });
});
