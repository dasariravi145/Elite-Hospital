import { describe, expect, it } from 'vitest';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  sanitizeApprovedLinkUrl,
  stripDangerousHtml,
  validateMediaBinarySignature,
} from '@/lib/security/sanitize-rich-text';
import {
  archiveMediaAssetByAdmin,
  prepareAndSaveMediaAssetByAdmin,
  publishOrScheduleContentPageByAdmin,
  restoreContentRevisionByAdmin,
  reviewContentPageByAdmin,
  reviewOrPublishCmsTreatmentByAdmin,
  saveCmsTreatmentByAdmin,
  saveContentPageDraftByAdmin,
  saveGalleryAlbumByAdmin,
  saveHospitalFactDraftByAdmin,
  verifyHospitalFactByAdmin,
} from '@/services/admin/cms-content-governance-service';
import {
  readPublicCmsPageFromUow,
  readPublicTreatmentsFromUow,
} from '@/services/admin/public-cms-live-service';
import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';

function makeStaffCtx(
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

const CONTENT_MANAGER_CTX = makeStaffCtx(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  ['CONTENT_MANAGER'],
  ['content.read', 'content.create', 'content.update', 'content.review', 'media.manage'],
);

const MEDICAL_REVIEWER_CTX = makeStaffCtx(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  ['MEDICAL_REVIEWER'],
  ['content.read', 'medical_content.review', 'facts.verify'],
);

const HOSPITAL_ADMIN_CTX = makeStaffCtx(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
  ['HOSPITAL_ADMIN'],
  [
    'content.read',
    'content.create',
    'content.update',
    'content.review',
    'content.publish',
    'content.archive',
    'medical_content.review',
    'media.manage',
    'facts.verify',
  ],
);

describe('CMS Content Lifecycle, XSS Safety, Draft Isolation, Facts & Media Governance', () => {
  it('strips dangerous HTML/XSS payloads and blocks javascript:/data: links cleanly', () => {
    const clean = stripDangerousHtml(
      '<p>Safe Hospital Guide</p><script>alert(1)</script><iframe src="https://evil.test"></iframe> onclick="steal()"',
    );
    expect(clean).toContain('Safe Hospital Guide');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('alert(1)');
    expect(clean).not.toContain('<iframe');
    expect(sanitizeApprovedLinkUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeApprovedLinkUrl('data:text/html,<svg onload=alert(1)>')).toBeNull();
    expect(sanitizeApprovedLinkUrl('/specialities/orthopaedics')).toBe(
      '/specialities/orthopaedics',
    );
  });

  it('keeps previously published page output untouched while editing drafts, enforces independent clinical sign-off, and restores revisions only to DRAFT', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();

    const first = await saveContentPageDraftByAdmin(
      {
        caller: CONTENT_MANAGER_CTX,
        pageKey: 'about',
        slug: '/about',
        title: { en: 'About v1', te: 'ఆసుపత్రి v1' },
        requiresClinicalReview: true,
        draftBlocks: [
          {
            id: 'b1',
            type: 'paragraph',
            order: 0,
            isVisible: true,
            title: { en: 'Mission v1', te: 'లక్ష్యం v1' },
            body: { en: 'Initial approved hospital details.<script>xss()</script>', te: '' },
          },
        ],
        changeSummary: 'v1 initial',
        correlationId: 'corr-cms-1',
      },
      uow,
    );
    expect(first.page.draftBlocks[0]!.body!.en).not.toContain('<script');
    expect(await readPublicCmsPageFromUow(uow, 'about')).toBeNull();

    // Author who edited v1 cannot clinically self-approve even if also holding medical_content.review
    const selfAuthorReviewer = makeStaffCtx(
      CONTENT_MANAGER_CTX.staff.id,
      ['MEDICAL_REVIEWER'],
      ['medical_content.review'],
    );
    await expect(
      reviewContentPageByAdmin(
        {
          caller: selfAuthorReviewer,
          pageId: first.page.id,
          expectedVersion: first.page.version,
          approvalKind: 'clinical',
          decision: 'APPROVE',
          correlationId: 'corr-cms-2',
        },
        uow,
      ),
    ).rejects.toThrow(/own edited content/i);

    // Unreviewed clinical page cannot be published directly
    await expect(
      publishOrScheduleContentPageByAdmin(
        {
          caller: HOSPITAL_ADMIN_CTX,
          pageId: first.page.id,
          expectedVersion: first.page.version,
          action: 'PUBLISH',
          correlationId: 'corr-cms-3',
        },
        uow,
      ),
    ).rejects.toThrow(/Clinical review approval is required/i);

    const clinicallyApproved = await reviewContentPageByAdmin(
      {
        caller: MEDICAL_REVIEWER_CTX,
        pageId: first.page.id,
        expectedVersion: first.page.version,
        approvalKind: 'clinical',
        decision: 'APPROVE',
        correlationId: 'corr-cms-4',
      },
      uow,
    );

    const published = await publishOrScheduleContentPageByAdmin(
      {
        caller: HOSPITAL_ADMIN_CTX,
        pageId: clinicallyApproved.id,
        expectedVersion: clinicallyApproved.version,
        action: 'PUBLISH',
        correlationId: 'corr-cms-5',
      },
      uow,
    );

    const liveV1 = await readPublicCmsPageFromUow(uow, 'about');
    expect(liveV1?.blocks[0]!.title?.en).toBe('Mission v1');

    // Now edit a new v2 draft — public view MUST continue serving v1!
    const v2Draft = await saveContentPageDraftByAdmin(
      {
        caller: CONTENT_MANAGER_CTX,
        pageId: published.id,
        expectedVersion: published.version,
        pageKey: 'about',
        slug: '/about',
        title: { en: 'About v2 Draft', te: '' },
        requiresClinicalReview: true,
        draftBlocks: [
          {
            id: 'b1',
            type: 'paragraph',
            order: 0,
            isVisible: true,
            title: { en: 'Unpublished Draft v2', te: '' },
            body: { en: 'Should NOT appear publicly yet', te: '' },
          },
        ],
        changeSummary: 'v2 unpublished draft',
        correlationId: 'corr-cms-6',
      },
      uow,
    );

    const liveStillV1 = await readPublicCmsPageFromUow(uow, 'about');
    expect(liveStillV1?.blocks[0]!.title?.en).toBe('Mission v1');

    // Restore v1 into DRAFT — creates fresh revision & keeps clinicalReviewStatus safe
    const restored = await restoreContentRevisionByAdmin(
      {
        caller: CONTENT_MANAGER_CTX,
        pageId: v2Draft.page.id,
        expectedVersion: v2Draft.page.version,
        revisionId: first.revision.id,
        correlationId: 'corr-cms-7',
      },
      uow,
    );
    expect(restored.page.status).toBe('DRAFT');
    expect(restored.revision.revisionNumber).toBe(v2Draft.page.currentRevisionNumber + 1);
  });

  it('requires facts.verify before provisional capacity facts become verified & tracks treatment clinical gate', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();

    const provisionalFact = await saveHospitalFactDraftByAdmin(
      {
        caller: CONTENT_MANAGER_CTX,
        factKey: 'total_hospital_beds',
        category: 'capacity',
        label: { en: 'Hospital Beds', te: 'ఆసుపత్రి పడకలు' },
        value: { en: '100 Beds', te: '100 పడకలు' },
        sourceReference: 'Draft Launch Overview',
        isPubliclyVisible: true,
        correlationId: 'corr-fact-1',
      },
      uow,
    );
    expect(provisionalFact.verificationStatus).toBe('provisional');

    await expect(
      verifyHospitalFactByAdmin(
        {
          caller: CONTENT_MANAGER_CTX,
          factId: provisionalFact.id,
          expectedVersion: provisionalFact.version,
          verificationStatus: 'verified',
          isPubliclyVisible: true,
          correlationId: 'corr-fact-2',
        },
        uow,
      ),
    ).rejects.toThrow();

    const verifiedFact = await verifyHospitalFactByAdmin(
      {
        caller: HOSPITAL_ADMIN_CTX,
        factId: provisionalFact.id,
        expectedVersion: provisionalFact.version,
        verificationStatus: 'verified',
        isPubliclyVisible: true,
        correlationId: 'corr-fact-3',
      },
      uow,
    );
    expect(verifiedFact.verificationStatus).toBe('verified');

    const treatmentDraft = await saveCmsTreatmentByAdmin(
      {
        caller: CONTENT_MANAGER_CTX,
        slug: 'cms-custom-knee-care',
        name: { en: 'Custom Knee Care', te: 'మోకాలి సంరక్షణ' },
        summary: { en: 'Orthopaedic overview', te: 'వివరాలు' },
        relatedSpecialitySlugs: ['orthopaedics'],
        correlationId: 'corr-tr-1',
      },
      uow,
    );
    await expect(
      reviewOrPublishCmsTreatmentByAdmin(
        {
          caller: HOSPITAL_ADMIN_CTX,
          treatmentId: treatmentDraft.id,
          expectedVersion: treatmentDraft.version,
          action: 'PUBLISH',
          correlationId: 'corr-tr-2',
        },
        uow,
      ),
    ).rejects.toThrow(/clinical review sign-off is required/i);

    const approvedTr = await reviewOrPublishCmsTreatmentByAdmin(
      {
        caller: MEDICAL_REVIEWER_CTX,
        treatmentId: treatmentDraft.id,
        expectedVersion: treatmentDraft.version,
        action: 'CLINICAL_APPROVE',
        correlationId: 'corr-tr-3',
      },
      uow,
    );
    await reviewOrPublishCmsTreatmentByAdmin(
      {
        caller: HOSPITAL_ADMIN_CTX,
        treatmentId: approvedTr.id,
        expectedVersion: approvedTr.version,
        action: 'PUBLISH',
        correlationId: 'corr-tr-4',
      },
      uow,
    );
    const liveTreatments = await readPublicTreatmentsFromUow(uow);
    expect(liveTreatments.some((t) => t.slug === 'cms-custom-knee-care')).toBe(true);
  });

  it('enforces media signature/SVG checks, patient consent rules, duplicate checksum detection, reference archive guard, and gallery consent', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();

    expect(
      validateMediaBinarySignature('image/svg+xml').valid,
    ).toBe(false);

    const badJpeg = Buffer.from('<html>script</html>').toString('base64');
    expect(
      validateMediaBinarySignature('image/jpeg', badJpeg).valid,
    ).toBe(false);

    // Reject identifiable patient media without consent
    await expect(
      prepareAndSaveMediaAssetByAdmin(
        {
          caller: CONTENT_MANAGER_CTX,
          assetKey: 'img-patient-ward-1',
          category: 'wards',
          mimeType: 'image/webp',
          byteSize: 80000,
          width: 1200,
          height: 800,
          altEn: 'Ward view',
          altTe: 'వార్డు',
          provenance: 'Hospital shoot',
          consentApproved: false,
          publicationEligible: true,
          isIdentifiablePatientPresent: true,
          sha256Checksum: 'a'.repeat(64),
          correlationId: 'corr-m-1',
        },
        uow,
      ),
    ).rejects.toThrow(/without documented patient consent/i);

    const registered = await prepareAndSaveMediaAssetByAdmin(
      {
        caller: CONTENT_MANAGER_CTX,
        assetKey: 'img-icu-clean',
        category: 'verified_facilities',
        mimeType: 'image/webp',
        byteSize: 85000,
        width: 1200,
        height: 800,
        altEn: 'Elite Hospital ICU',
        altTe: 'ఐసీయూ',
        provenance: 'Hospital campus photo',
        consentApproved: true,
        publicationEligible: true,
        isIdentifiablePatientPresent: false,
        sha256Checksum: 'b'.repeat(64),
        correlationId: 'corr-m-2',
      },
      uow,
    );
    expect(registered.uploadContract.storageProviderStatus).toBe('storage_unavailable');

    // Duplicate checksum detection
    await expect(
      prepareAndSaveMediaAssetByAdmin(
        {
          caller: CONTENT_MANAGER_CTX,
          assetKey: 'img-icu-dup',
          category: 'verified_facilities',
          mimeType: 'image/webp',
          byteSize: 85000,
          width: 1200,
          height: 800,
          altEn: 'Duplicate',
          altTe: '',
          provenance: 'Hospital photo',
          consentApproved: true,
          publicationEligible: false,
          isIdentifiablePatientPresent: false,
          sha256Checksum: 'b'.repeat(64),
          correlationId: 'corr-m-3',
        },
        uow,
      ),
    ).rejects.toThrow(/Duplicate media checksum/i);

    // Gallery cannot publish unconsented/missing assets
    await expect(
      saveGalleryAlbumByAdmin(
        {
          caller: HOSPITAL_ADMIN_CTX,
          slug: 'bad-album',
          title: { en: 'Bad Album', te: '' },
          status: 'PUBLISHED',
          items: [
            {
              mediaAssetKey: 'non-existent-asset',
              caption: null,
              altText: { en: 'Alt', te: '' },
              displayOrder: 0,
            },
          ],
          correlationId: 'corr-g-1',
        },
        uow,
      ),
    ).rejects.toThrow(/missing publication eligibility/i);

    // Bind asset to published gallery album, then verify archive protection triggers
    await saveGalleryAlbumByAdmin(
      {
        caller: HOSPITAL_ADMIN_CTX,
        slug: 'icu-campus',
        title: { en: 'ICU Campus Album', te: 'ఐసీయూ' },
        status: 'PUBLISHED',
        items: [
          {
            mediaAssetKey: 'img-icu-clean',
            caption: null,
            altText: { en: 'ICU', te: 'ఐసీయూ' },
            displayOrder: 0,
          },
        ],
        correlationId: 'corr-g-2',
      },
      uow,
    );

    await expect(
      archiveMediaAssetByAdmin(
        {
          caller: CONTENT_MANAGER_CTX,
          assetId: registered.asset.id,
          expectedVersion: registered.asset.version,
          correlationId: 'corr-m-4',
        },
        uow,
      ),
    ).rejects.toThrow(/actively referenced/i);
  });
});
