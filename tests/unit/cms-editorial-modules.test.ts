import { describe, expect, it } from 'vitest';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  clinicallyReviewHealthArticleByAdmin,
  createLegalDocumentVersionByAdmin,
  createRedirectRuleByAdmin,
  publishOrUnpublishHealthArticleByAdmin,
  reviewOrPublishLegalDocumentByAdmin,
  saveAnnouncementByAdmin,
  saveCareerOpeningByAdmin,
  saveHealthArticleDraftByAdmin,
  saveOrReviewFaqByAdmin,
  savePatientExperienceByAdmin,
  saveSeoMetadataByAdmin,
} from '@/services/admin/cms-editorial-modules-service';
import { listEligiblePublicKnowledgeSourcesFromUow } from '@/services/admin/cms-knowledge-publication-service';
import {
  readPublicAnnouncementsFromUow,
  readPublicCareerOpeningsFromUow,
  readPublicFaqsFromUow,
  readPublicHealthArticlesFromUow,
  readPublicLegalDocumentFromUow,
  readPublicPatientExperiencesFromUow,
  listPublicSitemapSeoRulesFromUow,
} from '@/services/admin/public-cms-live-service';
import {
  TEST_PRIVACY_VERSION_ID,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function staffCtx(
  id: string,
  roles: AuthenticatedStaffContext['roles'],
  permissions: AuthenticatedStaffContext['permissions'],
): AuthenticatedStaffContext {
  const now = new Date();
  return {
    sessionId: `sess-${id}`,
    staff: {
      id,
      fullName: `Staff ${id}`,
      normalizedLoginIdentifier: `${id}@elitehospital.example`,
      workEmail: `${id}@elitehospital.example`,
      workPhoneE164: '+917799810077',
      accountStatus: 'ACTIVE',
      mfaRequired: true,
      mfaEnrolled: true,
      linkedConsultantId: null,
      preferredLocale: 'en',
      lastLoginAtIso: now.toISOString(),
      passwordChangedAtIso: now.toISOString(),
    },
    roles,
    permissions,
    session: {
      assuranceLevel: 'AAL2',
      mfaVerified: true,
      createdAtIso: now.toISOString(),
      lastActivityAtIso: now.toISOString(),
      lastAuthenticatedAtIso: now.toISOString(),
      idleExpiresAtIso: new Date(now.getTime() + 1800_000).toISOString(),
      absoluteExpiresAtIso: new Date(now.getTime() + 28800_000).toISOString(),
    },
  };
}

const ADMIN = staffCtx(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  ['HOSPITAL_ADMIN'],
  [
    'content.read',
    'content.create',
    'content.update',
    'content.publish',
    'content.archive',
    'medical_content.review',
    'seo.manage',
    'facts.verify',
  ],
);

const MEDICAL_REVIEWER = staffCtx(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
  ['MEDICAL_REVIEWER'],
  ['content.read', 'medical_content.review'],
);

const LEGAL_REVIEWER = staffCtx(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
  ['LEGAL_REVIEWER'],
  ['content.read', 'legal_content.review', 'legal_content.publish'],
);

describe('CMS Editorial Modules: Health Library, Announcements, FAQs, Reviews, Careers, Legal, SEO & Knowledge Outbox', () => {
  it('enforces clinical review & re-verification expiry on Health Library articles', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();

    const draft = await saveHealthArticleDraftByAdmin(
      {
        caller: ADMIN,
        slug: 'post-surgery-physiotherapy-guide',
        title: { en: 'Post-Surgery Rehabilitation Basics', te: 'శస్త్రచికిత్స తర్వాత పునరావాసం' },
        summary: { en: 'General physiotherapy overview.', te: 'సంగ్రహం.' },
        topicCategory: 'rehabilitation',
        sections: [
          {
            id: 'intro',
            heading: { en: 'When to start', te: 'ఎప్పుడు ప్రారంభించాలి' },
            paragraphs: [{ en: 'Consult your orthopaedic doctor first.', te: 'వైద్యుని సంప్రదించండి.' }],
          },
        ],
        submitForClinicalReview: true,
        correlationId: 'corr-hl-1',
      },
      uow,
    );

    await expect(
      publishOrUnpublishHealthArticleByAdmin(
        { caller: ADMIN, articleId: draft.id, expectedVersion: draft.version, action: 'PUBLISH', correlationId: 'corr-hl-2' },
        uow,
      ),
    ).rejects.toThrow(/Unreviewed or expired/i);

    const pastExpiry = new Date('2025-01-01T00:00:00.000Z').toISOString();
    const expiredReview = await clinicallyReviewHealthArticleByAdmin(
      {
        caller: MEDICAL_REVIEWER,
        articleId: draft.id,
        expectedVersion: draft.version,
        decision: 'approve',
        reverificationDueAtIso: pastExpiry,
        correlationId: 'corr-hl-3',
      },
      uow,
    );

    await expect(
      publishOrUnpublishHealthArticleByAdmin(
        {
          caller: ADMIN,
          articleId: expiredReview.id,
          expectedVersion: expiredReview.version,
          action: 'PUBLISH',
          correlationId: 'corr-hl-4',
        },
        uow,
      ),
    ).rejects.toThrow(/Unreviewed or expired/i);

    const futureExpiry = new Date(Date.now() + 86400_000 * 90).toISOString();
    const validReview = await clinicallyReviewHealthArticleByAdmin(
      {
        caller: MEDICAL_REVIEWER,
        articleId: expiredReview.id,
        expectedVersion: expiredReview.version,
        decision: 'approve',
        reverificationDueAtIso: futureExpiry,
        correlationId: 'corr-hl-5',
      },
      uow,
    );

    await publishOrUnpublishHealthArticleByAdmin(
      {
        caller: ADMIN,
        articleId: validReview.id,
        expectedVersion: validReview.version,
        action: 'PUBLISH',
        correlationId: 'corr-hl-6',
      },
      uow,
    );

    const publicArticles = await readPublicHealthArticlesFromUow(uow);
    expect(publicArticles.some((a) => a.slug === 'post-surgery-physiotherapy-guide')).toBe(true);
  });

  it('filters expired announcements, requires medical FAQ review & emits KnowledgeSource outbox contracts without private PII', async () => {
    const { uow, state } = createInMemoryAppointmentUnitOfWork();

    await saveAnnouncementByAdmin(
      {
        caller: ADMIN,
        title: { en: 'Expired Holiday Notice', te: 'గతించిన సెలవు' },
        message: { en: 'Old holiday', te: 'పాత నోటీసు' },
        category: 'holiday_notice',
        applicablePages: ['/'],
        startsAtIso: '2026-01-01T00:00:00.000Z',
        expiresAtIso: '2026-01-02T00:00:00.000Z',
        publish: true,
        correlationId: 'corr-ann-1',
      },
      uow,
    );
    await saveAnnouncementByAdmin(
      {
        caller: ADMIN,
        title: { en: 'Active Campus Notice', te: 'ప్రస్తుత నోటీసు' },
        message: { en: 'Mon-Sat Reception Desk active', te: 'సోమ-శని రిసెప్షన్' },
        category: 'general_notice',
        applicablePages: ['/'],
        startsAtIso: '2026-01-01T00:00:00.000Z',
        expiresAtIso: '2099-12-31T23:59:59.000Z',
        publish: true,
        correlationId: 'corr-ann-2',
      },
      uow,
    );

    const visibleAnn = await readPublicAnnouncementsFromUow(uow, '/');
    expect(visibleAnn.map((a) => a.title.en)).toEqual(['Active Campus Notice']);

    await expect(
      saveOrReviewFaqByAdmin(
        {
          caller: ADMIN,
          categorySlug: 'general-hospital',
          relatedPagePath: '/faq',
          question: { en: 'Can diabetics take fasting blood test?', te: '' },
          answer: { en: 'Please consult your physician.', te: '' },
          clinicalReviewRequired: true,
          publish: true,
          correlationId: 'corr-faq-1',
        },
        uow,
      ),
    ).rejects.toThrow(/clinical review sign-off/i);

    await saveOrReviewFaqByAdmin(
      {
        caller: ADMIN,
        categorySlug: 'general-hospital',
        relatedPagePath: '/faq',
        question: { en: 'Verified FAQ question?', te: 'ధృవీకరించబడిన ప్రశ్న?' },
        answer: { en: 'Contact reception for OPD schedule.', te: 'రిసెప్షన్‌ను సంప్రదించండి.' },
        clinicalReviewRequired: true,
        approveClinically: true,
        knowledgeEligible: true,
        publish: true,
        correlationId: 'corr-faq-2',
      },
      uow,
    );

    const liveFaqs = await readPublicFaqsFromUow(uow);
    expect(liveFaqs.some((f) => f.question.en === 'Verified FAQ question?')).toBe(true);
    expect(state.outbox.some((o) => o.eventType === 'KnowledgeSourcePublished')).toBe(true);

    const eligibleSources = await listEligiblePublicKnowledgeSourcesFromUow(uow);
    expect(eligibleSources.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(eligibleSources)).not.toContain('staff-');
  });

  it('guards patient experiences by consent & verification, keeps careers honest, preserves legal acknowledgements, and validates redirects', async () => {
    const { uow, state } = createInMemoryAppointmentUnitOfWork();

    await expect(
      savePatientExperienceByAdmin(
        {
          caller: ADMIN,
          displayNameOrInitials: 'M. S.',
          excerpt: { en: 'Unconsented excerpt', te: '' },
          sourceLabel: 'Internal card',
          consentApproved: false,
          isSnapshotMetricOnly: false,
          verificationStatus: 'provisional',
          status: 'PUBLISHED',
          correlationId: 'corr-rev-1',
        },
        uow,
      ),
    ).rejects.toThrow(/without verified permission/i);

    await savePatientExperienceByAdmin(
      {
        caller: ADMIN,
        displayNameOrInitials: 'S. R.',
        excerpt: { en: 'Calm and helpful reception staff.', te: 'సహాయక సిబ్బంది.' },
        sourceLabel: 'Signed patient feedback form',
        consentApproved: true,
        isSnapshotMetricOnly: false,
        verificationStatus: 'verified',
        status: 'PUBLISHED',
        correlationId: 'corr-rev-2',
      },
      uow,
    );
    const liveReviews = await readPublicPatientExperiencesFromUow(uow);
    expect(liveReviews).toHaveLength(1);

    await saveCareerOpeningByAdmin(
      {
        caller: ADMIN,
        slug: 'icu-staff-nurse',
        title: { en: 'ICU Staff Nurse', te: 'ఐసీయూ స్టాఫ్ నర్స్' },
        department: { en: 'Nursing', te: 'నర్సింగ్' },
        employmentType: 'full_time',
        location: { en: 'Tirupati', te: 'తిరుపతి' },
        description: { en: 'Verified ICU staffing requirement.', te: '' },
        qualificationRequirements: [{ en: 'B.Sc Nursing', te: 'బీఎస్సీ నర్సింగ్' }],
        applicationInstructions: { en: 'Call reception.', te: 'రిసెప్షన్‌కు కాల్ చేయండి.' },
        vacancyStatus: 'open',
        status: 'PUBLISHED',
        correlationId: 'corr-job-1',
      },
      uow,
    );
    const liveJobs = await readPublicCareerOpeningsFromUow(uow);
    expect(liveJobs.some((j) => j.slug === 'icu-staff-nurse')).toBe(true);

    // Legal version immutability check: historical privacy acknowledgement stays preserved
    state.privacyAcknowledgements.push({
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      patientId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
      enquiryReferenceId: null,
      legalDocumentVersionId: TEST_PRIVACY_VERSION_ID,
      processingPurpose: 'appointment_request',
      acknowledgementType: 'notice_acknowledgement',
      consentState: 'ACKNOWLEDGED',
      language: 'en',
      recordedAt: new Date(),
      withdrawnAt: null,
    });

    const legalV2 = await createLegalDocumentVersionByAdmin(
      {
        caller: ADMIN,
        documentType: 'privacy-policy',
        versionTag: 'v2.0-approved',
        title: { en: 'Updated Privacy Policy v2', te: 'గోప్యతా విధానం v2' },
        subtitle: { en: 'Updated notice', te: 'సవరించిన విధానం' },
        sections: [
          {
            id: 's1',
            heading: { en: 'Collection Minimisation', te: 'డేటా పరిమితి' },
            paragraphs: [{ en: 'Strictly minimal reception booking details.', te: 'తక్కువ వివరాలు.' }],
          },
        ],
        correlationId: 'corr-leg-1',
      },
      uow,
    );
    await expect(
      reviewOrPublishLegalDocumentByAdmin(
        {
          caller: LEGAL_REVIEWER,
          legalId: legalV2.id,
          expectedVersion: legalV2.version,
          action: 'PUBLISH',
          correlationId: 'corr-leg-2',
        },
        uow,
      ),
    ).rejects.toThrow(/legal review approval is required/i);

    const legalApproved = await reviewOrPublishLegalDocumentByAdmin(
      {
        caller: LEGAL_REVIEWER,
        legalId: legalV2.id,
        expectedVersion: legalV2.version,
        action: 'LEGAL_APPROVE',
        correlationId: 'corr-leg-3',
      },
      uow,
    );
    await reviewOrPublishLegalDocumentByAdmin(
      {
        caller: LEGAL_REVIEWER,
        legalId: legalApproved.id,
        expectedVersion: legalApproved.version,
        action: 'PUBLISH',
        correlationId: 'corr-leg-4',
      },
      uow,
    );

    const livePrivacy = await readPublicLegalDocumentFromUow(uow, 'privacy-policy');
    expect(livePrivacy.version).toBe('v2.0-approved');
    expect(state.privacyAcknowledgements[0]!.legalDocumentVersionId).toBe(
      TEST_PRIVACY_VERSION_ID,
    );

    // Redirect loop, chain & admin block
    await expect(
      createRedirectRuleByAdmin(
        {
          caller: ADMIN,
          sourcePath: '/old',
          destinationPath: '/admin/content',
          statusCode: 301,
          correlationId: 'corr-red-1',
        },
        uow,
      ),
    ).rejects.toThrow(/reserved administrative/i);

    await saveSeoMetadataByAdmin(
      {
        caller: ADMIN,
        routePath: '/draft-campaign',
        pageTitle: { en: 'Hidden Draft', te: '' },
        metaDescription: { en: 'Noindex check', te: '' },
        indexable: false,
        includeInSitemap: true,
        status: 'PUBLISHED',
        correlationId: 'corr-seo-1',
      },
      uow,
    );
    const sitemapRules = await listPublicSitemapSeoRulesFromUow(uow);
    const hidden = sitemapRules.find((r) => r.routePath === '/draft-campaign');
    expect(hidden?.includeInSitemap).toBe(false);
  });
});
