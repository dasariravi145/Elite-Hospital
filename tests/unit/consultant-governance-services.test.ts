import { describe, expect, it } from 'vitest';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { getSystemRoleDefinition } from '@/domain/admin/rbac';
import { DomainError } from '@/domain/errors';
import {
  addConsultantQualificationByAdmin,
  approveConsultationFeeByAdmin,
  createConsultantProfileByAdmin,
  listSpecialitiesForAdmin,
  publishConsultantProfileByAdmin,
  publishSpecialityByAdmin,
  registerManagedMediaAssetByAdmin,
  reviewSpecialityClinicalContentByAdmin,
  submitConsultantOwnProfileChangeRequest,
  unpublishConsultantProfileByAdmin,
  updateConsultantOperationalStatusByAdmin,
  updateConsultantProfileByAdmin,
  updateSpecialityGovernanceByAdmin,
  upsertConsultationFeeByAdmin,
  verifyConsultantQualificationByAdmin,
  verifyConsultantRegistrationByAdmin,
} from '@/services/admin/consultant-governance-service';
import { readPublicConsultantsFromUow } from '@/services/admin/public-content-invalidation-service';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import {
  TEST_ORTHO_SPEC_ID,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function makeStaffContext(overrides: {
  id: string;
  roles: ReadonlyArray<string>;
  linkedConsultantId?: string | null;
}): AuthenticatedStaffContext {
  const permSet = new Set<AuthenticatedStaffContext['permissions'][number]>();
  for (const r of overrides.roles) {
    const def = getSystemRoleDefinition(r);
    if (def) {
      for (const p of def.permissions) permSet.add(p);
    }
  }
  return {
    sessionId: `sess-${overrides.id}`,
    staff: {
      id: overrides.id,
      fullName: `Staff ${overrides.id}`,
      normalizedLoginIdentifier: `${overrides.id}@elitehospital.example`,
      workEmail: `${overrides.id}@elitehospital.example`,
      workPhoneE164: '+917799810077',
      accountStatus: 'ACTIVE',
      mfaRequired: true,
      mfaEnrolled: true,
      linkedConsultantId: overrides.linkedConsultantId ?? null,
      preferredLocale: 'en',
      lastLoginAtIso: '2026-11-26T04:00:00.000Z',
      passwordChangedAtIso: '2026-11-26T04:00:00.000Z',
    },
    roles: [...overrides.roles],
    permissions: Array.from(permSet),
    session: {
      assuranceLevel: 'AAL2',
      mfaVerified: true,
      createdAtIso: '2026-11-26T04:00:00.000Z',
      lastActivityAtIso: '2026-11-26T04:05:00.000Z',
      lastAuthenticatedAtIso: '2026-11-26T04:05:00.000Z',
      idleExpiresAtIso: '2026-11-26T05:00:00.000Z',
      absoluteExpiresAtIso: '2026-11-26T12:00:00.000Z',
    },
  };
}

describe('Prompt 16 Consultant & Speciality Governance Services', () => {
  const clock = createFixedClock('2026-11-26T05:00:00.000Z');
  const hospitalAdmin = makeStaffContext({ id: 'admin-1', roles: ['HOSPITAL_ADMIN'] });
  const contentManager = makeStaffContext({ id: 'content-1', roles: ['CONTENT_MANAGER'] });
  const medicalReviewer = makeStaffContext({ id: 'reviewer-1', roles: ['MEDICAL_REVIEWER'] });
  const financeAdmin = makeStaffContext({ id: 'super-1', roles: ['SUPER_ADMIN'] });

  it('enforces draft isolation across published consultant edits, blocks self-verification, and validates media/fee gates', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    // 1. Create consultant profile as draft
    const created = await createConsultantProfileByAdmin(
      {
        caller: contentManager,
        slug: 'dr-kavitha-rao',
        fullName: 'Kavitha Rao',
        approvedTitle: 'Dr.',
        designation: { en: 'Senior Orthopaedic Specialist', te: 'సీనియర్ ఆర్థోపెడిక్ నిపుణులు' },
        primarySpecialityId: TEST_ORTHO_SPEC_ID,
        qualificationsSummary: 'MBBS, MS (Orthopaedics)',
        languagesSpoken: ['en', 'te'],
        consultationTypes: ['in_person', 'follow_up'],
        correlationId: 'corr-1',
      },
      uow,
    );
    expect(created.publicationStatus).toBe('unpublished');
    expect(created.verificationStatus).toBe('provisional');

    // Duplicate slug is rejected cleanly
    await expect(
      createConsultantProfileByAdmin(
        {
          caller: contentManager,
          slug: 'dr-kavitha-rao',
          fullName: 'Duplicate Name',
          primarySpecialityId: TEST_ORTHO_SPEC_ID,
          qualificationsSummary: 'MBBS',
          correlationId: 'corr-dup',
        },
        uow,
      ),
    ).rejects.toThrowError(DomainError);

    // 2. Content manager CANNOT verify registration (lacks consultants.verify)
    await expect(
      verifyConsultantRegistrationByAdmin(
        {
          caller: contentManager,
          consultantId: created.id,
          expectedVersion: created.version,
          registrationVerificationState: 'VERIFIED',
          registrationNumber: 'APMC-9981',
          registrationAuthority: 'AP Medical Council',
          verificationSource: 'Official Portal',
          internalVerificationNotes: 'Internal check note - strictly private',
          registrationDisplayApproved: true,
          correlationId: 'corr-2',
          clock,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    // 3. Consultant with clinical authority CANNOT verify their own linked profile
    const selfVerifyCaller: AuthenticatedStaffContext = {
      ...medicalReviewer,
      staff: { ...medicalReviewer.staff, linkedConsultantId: created.id },
    };
    await expect(
      verifyConsultantRegistrationByAdmin(
        {
          caller: selfVerifyCaller,
          consultantId: created.id,
          expectedVersion: created.version,
          registrationVerificationState: 'VERIFIED',
          registrationNumber: 'APMC-9981',
          registrationAuthority: 'AP Medical Council',
          verificationSource: 'Official Portal',
          internalVerificationNotes: 'Private self note',
          registrationDisplayApproved: true,
          correlationId: 'corr-self',
          clock,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    // 4. Portrait SVG/oversize rejected; valid JPEG metadata registered without DB binary storage
    await expect(
      registerManagedMediaAssetByAdmin(
        {
          caller: contentManager,
          assetKey: 'bad-svg',
          category: 'consultant_portrait',
          mimeType: 'image/svg+xml',
          byteSize: 2048,
          width: 600,
          height: 600,
          altEn: 'Bad',
          altTe: 'తప్పు',
          provenance: 'upload',
          consentApproved: true,
          publicationEligible: true,
          correlationId: 'corr-svg',
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    const asset = await registerManagedMediaAssetByAdmin(
      {
        caller: contentManager,
        assetKey: 'dr-kavitha-portrait',
        category: 'consultant_portrait',
        mimeType: 'image/jpeg',
        byteSize: 240_000,
        width: 800,
        height: 1000,
        altEn: 'Portrait of Dr. Kavitha Rao',
        altTe: 'డా. కవిత రావు చిత్రం',
        provenance: 'hospital_approved_studio',
        consentApproved: true,
        publicationEligible: true,
        correlationId: 'corr-jpg',
      },
      uow,
    );
    expect(asset.storageProviderStatus).toBe('storage_unavailable');

    // 5. Medical Reviewer verifies registration & structured qualification; Fee needs finance approval
    const verified = await verifyConsultantRegistrationByAdmin(
      {
        caller: medicalReviewer,
        consultantId: created.id,
        expectedVersion: created.version,
        registrationVerificationState: 'VERIFIED',
        registrationNumber: 'APMC-9981',
        registrationAuthority: 'AP Medical Council',
        verificationSource: 'APMC Registry Verification 2026',
        internalVerificationNotes: 'CONFIDENTIAL INTERNAL VERIFICATION MEMO',
        registrationDisplayApproved: true,
        correlationId: 'corr-verify',
        clock,
      },
      uow,
    );

    const qual = await addConsultantQualificationByAdmin(
      {
        caller: contentManager,
        consultantId: created.id,
        degreeName: 'Fellowship in Joint Replacement',
        institution: 'Tirupati Clinical Centre',
        completionYear: 2020,
        correlationId: 'corr-qual',
      },
      uow,
    );
    await verifyConsultantQualificationByAdmin(
      {
        caller: medicalReviewer,
        consultantId: created.id,
        qualificationId: qual.id,
        verificationStatus: 'verified',
        approvedForPublic: true,
        correlationId: 'corr-qual-ver',
        clock,
      },
      uow,
    );

    const draftFee = await upsertConsultationFeeByAdmin(
      {
        caller: hospitalAdmin,
        consultantId: created.id,
        consultationType: 'in_person',
        amountMinorUnits: 60000,
        effectiveStartDate: '2026-12-01',
        correlationId: 'corr-fee-draft',
      },
      uow,
    );
    expect(draftFee.approvedForPublic).toBe(false);

    // Approve fee via SUPER_ADMIN / fees.approve
    await approveConsultationFeeByAdmin(
      {
        caller: financeAdmin,
        consultantId: created.id,
        feeId: draftFee.id,
        expectedVersion: draftFee.version,
        decision: 'approve',
        approvedForPublic: true,
        correlationId: 'corr-fee-approve',
        clock,
      },
      uow,
    );

    // 6. Publish snapshot -> appears publicly without internal verification notes
    const published = await publishConsultantProfileByAdmin(
      {
        caller: hospitalAdmin,
        consultantId: created.id,
        expectedVersion: verified.version,
        correlationId: 'corr-pub',
        clock,
      },
      uow,
    );
    expect(published.hasPublishedSnapshot).toBe(true);
    expect(
      uow.state.outbox.some(
        (e) =>
          e.eventType === 'ConsultantProfilePublished' &&
          e.aggregateId === created.id,
      ),
    ).toBe(true);

    // 7. Edit published profile to draft designation — live public view MUST preserve old snapshot!
    const drafted = await updateConsultantProfileByAdmin(
      {
        caller: contentManager,
        consultantId: created.id,
        expectedVersion: published.version,
        designation: { en: 'UNREVIEWED DRAFT DESIGNATION', te: 'సమీక్షించని డ్రాఫ్ట్' },
        correlationId: 'corr-draft-isolation',
      },
      uow,
    );
    expect(drafted.profileWorkflowStatus).toBe('DRAFT');
    expect(drafted.publicPreviewDto.designation?.en).toBe('UNREVIEWED DRAFT DESIGNATION');

    const livePublic = await readPublicConsultantsFromUow(uow);
    const publicKavitha = livePublic.consultants.find((c) => c.id === created.id);
    expect(publicKavitha).toBeDefined();
    expect(publicKavitha?.designation?.en).toBe('Senior Orthopaedic Specialist');
    expect(publicKavitha?.approvedFees[0]?.amountMinorUnits).toBe(60000);
    expect(JSON.stringify(publicKavitha)).not.toContain('CONFIDENTIAL INTERNAL VERIFICATION MEMO');

    // Re-publish promotes updated draft cleanly
    const republished = await publishConsultantProfileByAdmin(
      {
        caller: hospitalAdmin,
        consultantId: created.id,
        expectedVersion: drafted.version,
        correlationId: 'corr-repub',
        clock,
      },
      uow,
    );
    const liveAfterRepub = await readPublicConsultantsFromUow(uow);
    expect(
      liveAfterRepub.consultants.find((c) => c.id === republished.id)?.designation?.en,
    ).toBe('UNREVIEWED DRAFT DESIGNATION');

    // Unpublish removes consultant cleanly
    await unpublishConsultantProfileByAdmin(
      {
        caller: hospitalAdmin,
        consultantId: created.id,
        expectedVersion: republished.version,
        correlationId: 'corr-unpub',
        clock,
      },
      uow,
    );
    const liveAfterUnpub = await readPublicConsultantsFromUow(uow);
    expect(liveAfterUnpub.consultants.some((c) => c.id === created.id)).toBe(false);
  });

  it('requires clinical review sign-off after speciality edits before publishing and allows consultant self-service request only for self', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const specs = await listSpecialitiesForAdmin(
      { caller: contentManager, correlationId: 'corr-sp-list' },
      uow,
    );
    const ortho = specs.find((s) => s.id === TEST_ORTHO_SPEC_ID)!;

    // Content edit resets clinical review state
    const editedSpec = await updateSpecialityGovernanceByAdmin(
      {
        caller: contentManager,
        specialityId: ortho.id,
        expectedVersion: ortho.version,
        headline: { en: 'Updated Joint & Spine Services', te: 'నవీకరించిన కీళ్ల సేవలు' },
        correlationId: 'corr-sp-edit',
      },
      uow,
    );
    expect(editedSpec.medicalReviewStatus).toBe('pending_medical_review');

    // Publishing before medical review is blocked cleanly
    await expect(
      publishSpecialityByAdmin(
        {
          caller: hospitalAdmin,
          specialityId: ortho.id,
          expectedVersion: editedSpec.version,
          publish: true,
          correlationId: 'corr-sp-pub-block',
          clock,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // Content manager CANNOT perform medical review
    await expect(
      reviewSpecialityClinicalContentByAdmin(
        {
          caller: contentManager,
          specialityId: ortho.id,
          expectedVersion: editedSpec.version,
          decision: 'approve',
          correlationId: 'corr-sp-rev-deny',
          clock,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    // Medical reviewer approves, then hospital admin publishes
    const reviewed = await reviewSpecialityClinicalContentByAdmin(
      {
        caller: medicalReviewer,
        specialityId: ortho.id,
        expectedVersion: editedSpec.version,
        decision: 'approve',
        correlationId: 'corr-sp-rev-ok',
        clock,
      },
      uow,
    );
    const publishedSpec = await publishSpecialityByAdmin(
      {
        caller: hospitalAdmin,
        specialityId: ortho.id,
        expectedVersion: reviewed.version,
        publish: true,
        correlationId: 'corr-sp-pub-ok',
        clock,
      },
      uow,
    );
    expect(publishedSpec.publicationStatus).toBe('published');
    expect(
      uow.state.outbox.some((e) => e.eventType === 'SpecialityPublished'),
    ).toBe(true);

    // Deactivation with future confirmed booking creates conflict task without deleting booking
    uow.state.appointments.push({
      id: '99900000-0000-4000-8000-000000000010',
      referenceCode: 'EH-2026-00991',
      patientId: '99900000-0000-4000-8000-000000000001',
      privacyAcknowledgementId: '11111111-1111-4111-8111-111111111111',
      specialityId: TEST_ORTHO_SPEC_ID,
      requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      consultationType: 'in_person',
      preferredDate: '2026-12-07',
      preferredSession: 'MORNING',
      confirmedStartAt: new Date('2026-12-07T04:00:00.000Z'),
      confirmedEndAt: new Date('2026-12-07T04:15:00.000Z'),
      status: 'CONFIRMED',
      requestSource: 'WEBSITE',
      preferredLanguage: 'en',
      patientFacingMessage: null,
      receptionVerifiedBy: 'admin-1',
      confirmedAt: new Date('2026-11-26T04:00:00.000Z'),
      cancelledAt: null,
      completedAt: null,
      retentionExpiresAt: null,
      createdAt: new Date('2026-11-26T04:00:00.000Z'),
      updatedAt: new Date('2026-11-26T04:00:00.000Z'),
      version: 1,
    });
    uow.state.allocations.push({
      id: '99900000-0000-4000-8000-000000000011',
      appointmentId: '99900000-0000-4000-8000-000000000010',
      consultantId: TEST_VERIFIED_CONSULTANT_ID,
      allocationMode: 'exact_slot',
      slotDate: '2026-12-07',
      sessionId: 'morning',
      confirmedStartAt: new Date('2026-12-07T04:00:00.000Z'),
      confirmedEndAt: new Date('2026-12-07T04:15:00.000Z'),
      capacityResourceRef: 'ortho:2026-12-07:morning',
      approvedCapacitySnapshot: 2,
      allocationStatus: 'ACTIVE',
      createdAt: new Date('2026-11-26T04:00:00.000Z'),
      releasedAt: null,
      version: 1,
    });

    const deact = await updateConsultantOperationalStatusByAdmin(
      {
        caller: hospitalAdmin,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        expectedVersion: 1,
        operationalStatus: 'TEMPORARILY_UNAVAILABLE',
        correlationId: 'corr-deact',
        clock,
      },
      uow,
    );
    expect(deact.flaggedFutureBookingsCount).toBe(1);
    expect(uow.state.appointments[0]?.status).toBe('CONFIRMED');
    expect(uow.state.consultantGovernance?.conflictTasks.length).toBe(1);

    // Consultant self-service change request: permitted for self, denied for other doctor
    const doctorCaller = makeStaffContext({
      id: 'doc-staff-1',
      roles: ['CONSULTANT'],
      linkedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
    });
    const reqSelf = await submitConsultantOwnProfileChangeRequest(
      {
        caller: doctorCaller,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        requestedChangesSummary: { bioUpdate: 'Add clinical fellowship training' },
        correlationId: 'corr-doc-self',
      },
      uow,
    );
    expect(reqSelf.id).toBeTruthy();

    await expect(
      submitConsultantOwnProfileChangeRequest(
        {
          caller: doctorCaller,
          consultantId: '99900000-0000-4000-8000-999999999999',
          requestedChangesSummary: { hack: true },
          correlationId: 'corr-doc-idor',
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
