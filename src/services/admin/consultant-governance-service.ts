import 'server-only';
import type {
  AdminConsultantDossierDTO,
  AdminConsultantListItemDTO,
  AdminSpecialityGovernanceDTO,
  ConsultantConsultationFeeEntity,
  ConsultantOperationalStatus,
  ConsultantQualificationGovernanceEntity,
  ConsultantRegistrationVerificationState,
  ConsultantSchedulingMode,
  ManagedMediaAssetEntity,
} from '@/domain/admin/consultant-types';
import { collectFutureAffectedAppointments } from '@/domain/admin/schedule-validation';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  ApprovalState,
  ConsultationTypeCode,
  PublicationState,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock, toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import { PUBLIC_CACHE_TAGS, revalidatePublicHospitalPages } from './public-content-invalidation-service';
import {
  hasStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_PORTRAIT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const MIN_MEDIA_DIMENSION = 200;
const MAX_MEDIA_DIMENSION = 4000;

function assertBilingualPair(
  pair: LocalizedText | null | undefined,
  fieldLabel: string,
  correlationId: string,
): void {
  if (!pair) return;
  if (!pair.en.trim() || !pair.te.trim()) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: `${fieldLabel} must provide both English and Telugu copy.`,
    });
  }
}

function assertValidSlug(slug: string, correlationId: string): void {
  if (!SLUG_RE.test(slug) || slug.length < 3 || slug.length > 100) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: 'Slug must be 3-100 lowercase alphanumeric characters joined by hyphens.',
    });
  }
}

export async function listConsultantsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly search?: string;
    readonly specialityId?: string;
    readonly verificationStatus?: VerificationStatus;
    readonly publicationStatus?: PublicationState;
    readonly operationalStatus?: ConsultantOperationalStatus;
    readonly isActive?: boolean;
    readonly sortBy?: 'display_order' | 'name_asc' | 'updated_desc';
    readonly limit: number;
    readonly offset: number;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly items: ReadonlyArray<AdminConsultantListItemDTO>;
  readonly totalCount: number;
}> {
  let assignedConsultantIdFilter: string | undefined;
  if (hasStaffPermission(input.caller, 'consultants.read')) {
    assignedConsultantIdFilter = undefined;
  } else if (hasStaffPermission(input.caller, 'consultants.read_own')) {
    if (!input.caller.staff.linkedConsultantId) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Own consultant read scope requires a linked consultant profile.',
      });
    }
    assignedConsultantIdFilter = input.caller.staff.linkedConsultantId;
  } else {
    requireStaffPermission(input.caller, 'consultants.read', input.correlationId);
  }

  return uow.getReadRepositories().consultantGovernance.listConsultantsDirectory({
    search: input.search,
    specialityId: input.specialityId,
    verificationStatus: input.verificationStatus,
    publicationStatus: input.publicationStatus,
    operationalStatus: input.operationalStatus,
    isActive: input.isActive,
    assignedConsultantIdFilter,
    sortBy: input.sortBy,
    pagination: { limit: input.limit, offset: input.offset },
  });
}

export async function getConsultantDossierForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<AdminConsultantDossierDTO> {
  if (hasStaffPermission(input.caller, 'consultants.read')) {
    // Authorised across all consultant dossiers
  } else if (hasStaffPermission(input.caller, 'consultants.read_own')) {
    if (input.caller.staff.linkedConsultantId !== input.consultantId) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Consultants may view only their own profile dossier.',
      });
    }
  } else {
    requireStaffPermission(input.caller, 'consultants.read', input.correlationId);
  }

  const dossier = await uow
    .getReadRepositories()
    .consultantGovernance.findConsultantDossier(input.consultantId);
  if (!dossier) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Consultant ${input.consultantId} not found.`,
    });
  }
  return dossier;
}

export async function createConsultantProfileByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly slug: string;
    readonly fullName: string;
    readonly approvedTitle?: string | null;
    readonly designation?: LocalizedText | null;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds?: ReadonlyArray<string>;
    readonly qualificationsSummary: string;
    readonly biography?: LocalizedText | null;
    readonly verifiedYearsOfExperience?: number | null;
    readonly clinicalInterests?: ReadonlyArray<LocalizedText>;
    readonly languagesSpoken?: ReadonlyArray<Locale>;
    readonly portraitAssetKey?: string | null;
    readonly portraitAlt?: LocalizedText | null;
    readonly portraitConsentApproved?: boolean;
    readonly consultationTypes?: ReadonlyArray<ConsultationTypeCode>;
    readonly schedulingMode?: ConsultantSchedulingMode;
    readonly generalConsultationSchedule?: LocalizedText | null;
    readonly onlineConsultationEligible?: boolean;
    readonly appointmentRequestEligible?: boolean;
    readonly displayOrder?: number;
    readonly sourceReference?: string;
    readonly registrationNumber?: string | null;
    readonly registrationAuthority?: string | null;
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AdminConsultantDossierDTO> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  const slug = input.slug.trim().toLowerCase();
  assertValidSlug(slug, input.correlationId);

  if (!input.fullName.trim() || !input.qualificationsSummary.trim()) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Consultant fullName and qualificationsSummary are required.',
    });
  }
  assertBilingualPair(input.designation, 'Designation', input.correlationId);
  assertBilingualPair(input.biography, 'Biography', input.correlationId);
  assertBilingualPair(input.portraitAlt, 'Portrait alt text', input.correlationId);
  assertBilingualPair(input.generalConsultationSchedule, 'OPD schedule summary', input.correlationId);

  if (
    input.verifiedYearsOfExperience !== undefined &&
    input.verifiedYearsOfExperience !== null &&
    (input.verifiedYearsOfExperience < 0 || input.verifiedYearsOfExperience > 70)
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Verified experience must be between 0 and 70 years.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const [existingSlug, primarySpec] = await Promise.all([
        repos.consultantGovernance.findConsultantVersionBySlug(slug),
        repos.specialities.findById(input.primarySpecialityId),
      ]);
      if (existingSlug) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: `Consultant slug "${slug}" is already assigned.`,
        });
      }
      if (!primarySpec) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Primary speciality does not exist.',
        });
      }

      if (input.portraitAssetKey) {
        const assets = await repos.consultantGovernance.listManagedMediaAssets();
        const matched = assets.find((a) => a.assetKey === input.portraitAssetKey);
        if (matched && (!matched.consentApproved || !matched.publicationEligible)) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage: 'Selected portrait asset lacks consent or publication eligibility.',
          });
        }
      }

      const created = await repos.consultantGovernance.createConsultantProfile({
        slug,
        fullName: input.fullName.trim(),
        approvedTitle: input.approvedTitle?.trim() || null,
        designation: input.designation ?? null,
        primarySpecialityId: input.primarySpecialityId,
        additionalSpecialityIds: input.additionalSpecialityIds ?? [],
        qualificationsSummary: input.qualificationsSummary.trim(),
        biography: input.biography ?? null,
        verifiedYearsOfExperience: input.verifiedYearsOfExperience ?? null,
        clinicalInterests: input.clinicalInterests ?? [],
        languagesSpoken: input.languagesSpoken?.length ? input.languagesSpoken : ['en'],
        portraitAssetKey: input.portraitAssetKey ?? null,
        portraitAlt: input.portraitAlt ?? null,
        portraitConsentApproved: Boolean(input.portraitConsentApproved),
        consultationTypes: input.consultationTypes?.length
          ? input.consultationTypes
          : ['in_person'],
        schedulingMode: input.schedulingMode ?? 'session_based',
        generalConsultationSchedule: input.generalConsultationSchedule ?? null,
        onlineConsultationEligible: Boolean(input.onlineConsultationEligible),
        appointmentRequestEligible: Boolean(input.appointmentRequestEligible),
        displayOrder: input.displayOrder ?? 100,
        sourceReference: input.sourceReference?.trim() || 'hospital_admin_onboarding',
        registrationNumber: input.registrationNumber?.trim() || null,
        registrationAuthority: input.registrationAuthority?.trim() || null,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.created',
        resourceType: 'consultant',
        resourceId: created.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          slug: created.slug,
          primarySpecialityId: created.primarySpecialityId,
          workflowStatus: created.profileWorkflowStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return created;
    },
  );
}

export async function updateConsultantProfileByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly fullName?: string;
    readonly approvedTitle?: string | null;
    readonly designation?: LocalizedText | null;
    readonly primarySpecialityId?: string;
    readonly additionalSpecialityIds?: ReadonlyArray<string>;
    readonly qualificationsSummary?: string;
    readonly biography?: LocalizedText | null;
    readonly verifiedYearsOfExperience?: number | null;
    readonly clinicalInterests?: ReadonlyArray<LocalizedText>;
    readonly languagesSpoken?: ReadonlyArray<Locale>;
    readonly portraitAssetKey?: string | null;
    readonly portraitAlt?: LocalizedText | null;
    readonly portraitConsentApproved?: boolean;
    readonly consultationTypes?: ReadonlyArray<ConsultationTypeCode>;
    readonly schedulingMode?: ConsultantSchedulingMode;
    readonly generalConsultationSchedule?: LocalizedText | null;
    readonly onlineConsultationEligible?: boolean;
    readonly appointmentRequestEligible?: boolean;
    readonly displayOrder?: number;
    readonly registrationNumber?: string | null;
    readonly registrationAuthority?: string | null;
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly submitForReview?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AdminConsultantDossierDTO> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  assertBilingualPair(input.designation, 'Designation', input.correlationId);
  assertBilingualPair(input.biography, 'Biography', input.correlationId);
  assertBilingualPair(input.portraitAlt, 'Portrait alt text', input.correlationId);
  assertBilingualPair(input.generalConsultationSchedule, 'OPD schedule summary', input.correlationId);

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const before = await repos.consultantGovernance.findConsultantDossier(
        input.consultantId,
      );
      if (!before) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Consultant ${input.consultantId} not found.`,
        });
      }

      if (input.primarySpecialityId) {
        const sp = await repos.specialities.findById(input.primarySpecialityId);
        if (!sp) {
          throw new DomainError({
            code: 'RESOURCE_NOT_FOUND',
            correlationId: input.correlationId,
            internalMessage: 'Target primary speciality not found.',
          });
        }
      }

      if (input.additionalSpecialityIds || input.primarySpecialityId) {
        await repos.consultantGovernance.upsertConsultantSpecialityAssignments({
          consultantId: input.consultantId,
          primarySpecialityId:
            input.primarySpecialityId ?? before.primarySpecialityId,
          additionalSpecialityIds:
            input.additionalSpecialityIds ??
            before.additionalSpecialities.map((a) => a.id),
          verificationStatus: before.verificationStatus,
        });
      }

      // Section 12: edits mark workflow DRAFT/PENDING_REVIEW without overwriting approvedPublicSnapshot.
      const nextWorkflow = input.submitForReview ? 'PENDING_REVIEW' : 'DRAFT';

      const updated =
        await repos.consultantGovernance.updateConsultantProfileWithOptimisticLock({
          consultantId: input.consultantId,
          expectedVersion: input.expectedVersion,
          fullName: input.fullName?.trim(),
          approvedTitle: input.approvedTitle,
          designation: input.designation,
          primarySpecialityId: input.primarySpecialityId,
          qualificationsSummary: input.qualificationsSummary?.trim(),
          biography: input.biography,
          verifiedYearsOfExperience: input.verifiedYearsOfExperience,
          clinicalInterests: input.clinicalInterests,
          languagesSpoken: input.languagesSpoken,
          portraitAssetKey: input.portraitAssetKey,
          portraitAlt: input.portraitAlt,
          portraitConsentApproved: input.portraitConsentApproved,
          consultationTypes: input.consultationTypes,
          schedulingMode: input.schedulingMode,
          generalConsultationSchedule: input.generalConsultationSchedule,
          onlineConsultationEligible: input.onlineConsultationEligible,
          appointmentRequestEligible: input.appointmentRequestEligible,
          displayOrder: input.displayOrder,
          registrationNumber: input.registrationNumber,
          registrationAuthority: input.registrationAuthority,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          profileWorkflowStatus: nextWorkflow,
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.draft_updated',
        resourceType: 'consultant',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          workflowStatus: updated.profileWorkflowStatus,
          preservedApprovedPublicSnapshot: updated.hasPublishedSnapshot,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}

export async function verifyConsultantRegistrationByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly registrationVerificationState: ConsultantRegistrationVerificationState;
    readonly registrationNumber: string | null;
    readonly registrationAuthority: string | null;
    readonly verificationSource: string;
    readonly internalVerificationNotes: string | null;
    readonly registrationDisplayApproved: boolean;
    readonly reverificationDueAtIso?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminConsultantDossierDTO> {
  requireStaffPermission(input.caller, 'consultants.verify', input.correlationId);

  if (
    input.caller.staff.linkedConsultantId &&
    input.caller.staff.linkedConsultantId === input.consultantId
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Consultants cannot self-verify or approve their own registration.',
    });
  }

  if (
    input.registrationVerificationState === 'VERIFIED' &&
    (!input.registrationNumber?.trim() ||
      !input.registrationAuthority?.trim() ||
      !input.verificationSource.trim())
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage:
        'Verified registration state requires registrationNumber, registrationAuthority, and verificationSource.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const mappedVerificationStatus: VerificationStatus =
    input.registrationVerificationState === 'VERIFIED'
      ? 'verified'
      : input.registrationVerificationState === 'PENDING_REVIEW'
        ? 'pending_review'
        : 'provisional';

  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const dossier = await repos.consultantGovernance.verifyConsultantRegistration({
        consultantId: input.consultantId,
        expectedVersion: input.expectedVersion,
        registrationVerificationState: input.registrationVerificationState,
        verificationStatus: mappedVerificationStatus,
        registrationNumber: input.registrationNumber?.trim() || null,
        registrationAuthority: input.registrationAuthority?.trim() || null,
        verificationSource: input.verificationSource.trim(),
        internalVerificationNotes: input.internalVerificationNotes?.trim() || null,
        registrationDisplayApproved:
          input.registrationVerificationState === 'VERIFIED' &&
          input.registrationDisplayApproved,
        reverificationDueAt: input.reverificationDueAtIso
          ? new Date(input.reverificationDueAtIso)
          : null,
        verifiedByStaffId: input.caller.staff.id,
        verifiedAt: now,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.registration_verified',
        resourceType: 'consultant',
        resourceId: dossier.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          registrationVerificationState: dossier.registrationVerificationState,
          verificationStatus: dossier.verificationStatus,
          registrationDisplayApproved:
            dossier.registrationPrivate.registrationDisplayApproved,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return dossier;
    },
  );

  if (updated.publicationStatus === 'published') {
    await revalidatePublicHospitalPages({ consultantSlug: updated.slug });
  }
  return updated;
}

export async function addConsultantQualificationByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly degreeName: string;
    readonly institution?: string | null;
    readonly completionYear?: number | null;
    readonly trainingNote?: LocalizedText | null;
    readonly displayOrder?: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantQualificationGovernanceEntity> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  if (!input.degreeName.trim()) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Qualification degree name is required.',
    });
  }
  assertBilingualPair(input.trainingNote, 'Qualification training note', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const qual = await repos.consultantGovernance.addQualification({
        consultantId: input.consultantId,
        degreeName: input.degreeName.trim(),
        institution: input.institution?.trim() || null,
        completionYear: input.completionYear ?? null,
        trainingNote: input.trainingNote ?? null,
        displayOrder: input.displayOrder ?? 10,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.qualification_added',
        resourceType: 'consultant',
        resourceId: input.consultantId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { qualificationId: qual.id, degreeName: qual.degreeName },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return qual;
    },
  );
}

export async function updateConsultantQualificationByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly qualificationId: string;
    readonly degreeName?: string;
    readonly institution?: string | null;
    readonly completionYear?: number | null;
    readonly trainingNote?: LocalizedText | null;
    readonly displayOrder?: number;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantQualificationGovernanceEntity> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  assertBilingualPair(input.trainingNote, 'Qualification training note', input.correlationId);
  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.consultantGovernance.updateQualification({
        qualificationId: input.qualificationId,
        consultantId: input.consultantId,
        degreeName: input.degreeName?.trim(),
        institution: input.institution,
        completionYear: input.completionYear,
        trainingNote: input.trainingNote,
        displayOrder: input.displayOrder,
      }),
  );
}

export async function verifyConsultantQualificationByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly qualificationId: string;
    readonly verificationStatus: VerificationStatus;
    readonly approvedForPublic: boolean;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantQualificationGovernanceEntity> {
  requireStaffPermission(input.caller, 'consultants.verify', input.correlationId);
  if (
    input.caller.staff.linkedConsultantId &&
    input.caller.staff.linkedConsultantId === input.consultantId
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Consultants cannot self-verify their own qualifications.',
    });
  }
  const now = (input.clock ?? systemClock).now();
  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.consultantGovernance.verifyQualification({
        qualificationId: input.qualificationId,
        consultantId: input.consultantId,
        verificationStatus: input.verificationStatus,
        approvedForPublic:
          input.verificationStatus === 'verified' ? input.approvedForPublic : false,
        verifiedByStaffId: input.caller.staff.id,
        verifiedAt: now,
      }),
  );
}

export async function reorderConsultantQualificationsByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly orderedQualificationIds: ReadonlyArray<string>;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<void> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      await repos.consultantGovernance.reorderQualifications(
        input.consultantId,
        input.orderedQualificationIds,
      );
    },
  );
}

export async function deleteConsultantQualificationByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly qualificationId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<void> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      await repos.consultantGovernance.deleteQualification(
        input.qualificationId,
        input.consultantId,
      );
    },
  );
}

export async function upsertConsultationFeeByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly feeId?: string;
    readonly expectedVersion?: number;
    readonly consultationType: ConsultationTypeCode;
    readonly amountMinorUnits: number;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantConsultationFeeEntity> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  if (!Number.isInteger(input.amountMinorUnits) || input.amountMinorUnits < 0 || input.amountMinorUnits > 10_000_000) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Consultation fee must be a valid non-negative integer amount in INR paise.',
    });
  }
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const fee = await repos.consultantGovernance.upsertConsultationFee({
        feeId: input.feeId,
        consultantId: input.consultantId,
        expectedVersion: input.expectedVersion,
        consultationType: input.consultationType,
        amountMinorUnits: input.amountMinorUnits,
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate ?? null,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.fee_draft_saved',
        resourceType: 'consultant',
        resourceId: input.consultantId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          feeId: fee.id,
          consultationType: fee.consultationType,
          approvalStatus: fee.approvalStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return fee;
    },
  );
}

export async function approveConsultationFeeByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly feeId: string;
    readonly expectedVersion: number;
    readonly decision: 'approve' | 'reject';
    readonly approvedForPublic: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantConsultationFeeEntity> {
  requireStaffPermission(input.caller, 'fees.approve', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const nextStatus: ApprovalState = input.decision === 'approve' ? 'approved' : 'rejected';

  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const fee = await repos.consultantGovernance.approveConsultationFee({
        feeId: input.feeId,
        consultantId: input.consultantId,
        expectedVersion: input.expectedVersion,
        approvalStatus: nextStatus,
        approvedForPublic: input.decision === 'approve' ? input.approvedForPublic : false,
        approvedByStaffId: input.caller.staff.id,
        approvedAt: now,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.fee_reviewed',
        resourceType: 'consultant',
        resourceId: input.consultantId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          feeId: fee.id,
          approvalStatus: fee.approvalStatus,
          approvedForPublic: fee.approvedForPublic,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `ApprovedConsultationInformationUpdated:${input.consultantId}:fee:${fee.id}:v${fee.version}`,
        eventType: 'ApprovedConsultationInformationUpdated',
        aggregateType: 'consultant',
        aggregateId: input.consultantId,
        channel: 'internal_desk',
        payload: {
          resourceType: 'consultant',
          resourceId: input.consultantId,
          action: 'fee_reviewed',
          publishedAtIso: now.toISOString(),
        },
        correlationId: input.correlationId,
      });

      return fee;
    },
  );

  await revalidatePublicHospitalPages();
  return updated;
}

export async function publishConsultantProfileByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminConsultantDossierDTO> {
  requireStaffPermission(input.caller, 'consultants.publish', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const published = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const dossier = await repos.consultantGovernance.findConsultantDossier(
        input.consultantId,
      );
      if (!dossier) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Consultant ${input.consultantId} not found.`,
        });
      }

      if (
        dossier.verificationStatus !== 'verified' ||
        dossier.registrationVerificationState !== 'VERIFIED'
      ) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Consultant profile cannot be published until medical registration and clinical verification are VERIFIED.',
        });
      }

      if (!dossier.designation?.en || !dossier.designation?.te) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Consultant publication requires approved bilingual English and Telugu designations.',
        });
      }

      const primarySpec = await repos.specialities.findById(
        dossier.primarySpecialityId,
      );
      if (!primarySpec || !primarySpec.isActive) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Primary speciality must be active before publishing consultant profile.',
        });
      }

      if (dossier.portraitAssetKey && !dossier.portraitConsentApproved) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Portrait consent approval is required when assigning a public portrait image.',
        });
      }

      const snapshotRecord: Record<string, unknown> = {
        ...dossier.publicPreviewDto,
        lastVerifiedAt: dossier.publicPreviewDto.lastVerifiedAt ?? now.toISOString(),
      };

      const nextDossier =
        await repos.consultantGovernance.transitionConsultantPublicationWorkflow({
          consultantId: dossier.id,
          expectedVersion: input.expectedVersion,
          profileWorkflowStatus: 'PUBLISHED',
          publicationStatus: 'published',
          approvedPublicSnapshot: snapshotRecord,
          publishedByStaffId: input.caller.staff.id,
          publishedAt: now,
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.published',
        resourceType: 'consultant',
        resourceId: nextDossier.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          slug: nextDossier.slug,
          primarySpecialityId: nextDossier.primarySpecialityId,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `ConsultantProfilePublished:${nextDossier.id}:v${nextDossier.version}`,
        eventType: 'ConsultantProfilePublished',
        aggregateType: 'consultant',
        aggregateId: nextDossier.id,
        channel: 'internal_desk',
        payload: {
          resourceType: 'consultant',
          resourceId: nextDossier.id,
          slug: nextDossier.slug,
          action: 'published',
          approvedPublicSummary: {
            displayName: nextDossier.displayName,
            primarySpecialitySlug: nextDossier.publicPreviewDto.primarySpecialitySlug,
          },
          publishedAtIso: now.toISOString(),
        },
        correlationId: input.correlationId,
      });

      return nextDossier;
    },
  );

  await revalidatePublicHospitalPages({
    consultantSlug: published.slug,
    specialitySlug: published.publicPreviewDto.primarySpecialitySlug,
    tags: [PUBLIC_CACHE_TAGS.consultants, PUBLIC_CACHE_TAGS.schedules],
  });

  return published;
}

export async function unpublishConsultantProfileByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminConsultantDossierDTO> {
  requireStaffPermission(input.caller, 'consultants.publish', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const unpublished = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const nextDossier =
        await repos.consultantGovernance.transitionConsultantPublicationWorkflow({
          consultantId: input.consultantId,
          expectedVersion: input.expectedVersion,
          profileWorkflowStatus: 'UNPUBLISHED',
          publicationStatus: 'unpublished',
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'consultant.unpublished',
        resourceType: 'consultant',
        resourceId: nextDossier.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { slug: nextDossier.slug },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `ConsultantProfileUnpublished:${nextDossier.id}:v${nextDossier.version}`,
        eventType: 'ConsultantProfileUnpublished',
        aggregateType: 'consultant',
        aggregateId: nextDossier.id,
        channel: 'internal_desk',
        payload: {
          resourceType: 'consultant',
          resourceId: nextDossier.id,
          slug: nextDossier.slug,
          action: 'unpublished',
          publishedAtIso: now.toISOString(),
        },
        correlationId: input.correlationId,
      });

      return nextDossier;
    },
  );

  await revalidatePublicHospitalPages({
    consultantSlug: unpublished.slug,
    specialitySlug: unpublished.publicPreviewDto.primarySpecialitySlug,
  });
  return unpublished;
}

export async function updateConsultantOperationalStatusByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly operationalStatus: ConsultantOperationalStatus;
    readonly appointmentRequestEligible?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly dossier: AdminConsultantDossierDTO;
  readonly flaggedFutureBookingsCount: number;
}> {
  if (input.operationalStatus === 'ARCHIVED') {
    requireStaffPermission(input.caller, 'consultants.archive', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'consultants.write', input.correlationId);
  }
  const now = (input.clock ?? systemClock).now();
  const todayIst = toHospitalIsoDate(now);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const outcome = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const nextActive = input.operationalStatus === 'ACTIVE';
      const nextEligible =
        input.operationalStatus === 'ACTIVE'
          ? (input.appointmentRequestEligible ?? true)
          : false;

      let flaggedFutureBookingsCount = 0;
      let affectedAllocations: ReturnType<typeof collectFutureAffectedAppointments> = [];
      if (input.operationalStatus !== 'ACTIVE') {
        const allocations =
          await repos.consultantGovernance.listActiveAllocationsForConsultant(
            input.consultantId,
            todayIst,
          );
        const cal = await repos.receptionOps.listCalendarWindowData({
          dateFromIso: todayIst,
          dateToIso: '2099-12-31',
          consultantId: input.consultantId,
        });
        affectedAllocations = collectFutureAffectedAppointments(
          allocations,
          cal.appointments,
          todayIst,
        );
        flaggedFutureBookingsCount = affectedAllocations.length;
      }

      const updated =
        await repos.consultantGovernance.transitionConsultantOperationalStatus({
          consultantId: input.consultantId,
          expectedVersion: input.expectedVersion,
          operationalStatus: input.operationalStatus,
          isActive: nextActive,
          appointmentRequestEligible: nextEligible,
        });

      if (affectedAllocations.length > 0) {
        await repos.consultantGovernance.createConflictTask({
          conflictType: 'CONSULTANT_DEACTIVATION_WITH_BOOKINGS',
          consultantId: input.consultantId,
          specialityId: updated.primarySpecialityId,
          conflictDate: affectedAllocations[0]!.allocation.slotDate,
          affectedAppointmentIds: affectedAllocations.map((item) => item.appointment.id),
          sourceEntityType: 'consultant_operational_status',
          sourceEntityId: input.consultantId,
        });
      }

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action:
          input.operationalStatus === 'ARCHIVED'
            ? 'consultant.archived'
            : 'consultant.operational_status_changed',
        resourceType: 'consultant',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          operationalStatus: input.operationalStatus,
          flaggedFutureBookingsCount,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (
        input.operationalStatus === 'ARCHIVED' ||
        input.operationalStatus === 'INACTIVE'
      ) {
        await repos.outbox.enqueue({
          idempotencyKey: `ConsultantProfileUnpublished:${updated.id}:status:${updated.version}`,
          eventType: 'ConsultantProfileUnpublished',
          aggregateType: 'consultant',
          aggregateId: updated.id,
          channel: 'internal_desk',
          payload: {
            resourceType: 'consultant',
            resourceId: updated.id,
            slug: updated.slug,
            action: 'status_deactivated',
            publishedAtIso: now.toISOString(),
          },
          correlationId: input.correlationId,
        });
      }

      return { dossier: updated, flaggedFutureBookingsCount };
    },
  );

  await revalidatePublicHospitalPages({ consultantSlug: outcome.dossier.slug });
  return outcome;
}

export async function submitConsultantOwnProfileChangeRequest(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly requestedChangesSummary: Readonly<Record<string, unknown>>;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<{ readonly id: string; readonly version: number }> {
  requireStaffPermission(
    input.caller,
    'consultants.request_profile_update',
    input.correlationId,
  );
  if (
    !input.caller.staff.linkedConsultantId ||
    input.caller.staff.linkedConsultantId !== input.consultantId
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Consultants can only submit profile update requests for themselves.',
    });
  }

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const req = await repos.consultantGovernance.submitConsultantProfileChangeRequest({
        consultantId: input.consultantId,
        submittedByStaffId: input.caller.staff.id,
        requestedChangesSummary: input.requestedChangesSummary,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'consultant.profile_change_requested',
        resourceType: 'consultant',
        resourceId: input.consultantId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { changeRequestId: req.id },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return req;
    },
  );
}

export async function listManagedMediaAssetsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly category?: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<ManagedMediaAssetEntity>> {
  requireStaffPermission(input.caller, 'consultants.read', input.correlationId);
  return uow.getReadRepositories().consultantGovernance.listManagedMediaAssets(input.category);
}

export async function registerManagedMediaAssetByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly assetKey: string;
    readonly objectKey?: string | null;
    readonly category: string;
    readonly mimeType: string;
    readonly byteSize: number;
    readonly width: number;
    readonly height: number;
    readonly altEn: string;
    readonly altTe: string;
    readonly provenance: string;
    readonly consentApproved: boolean;
    readonly publicationEligible: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<ManagedMediaAssetEntity> {
  requireStaffPermission(input.caller, 'consultants.write', input.correlationId);

  if (!ALLOWED_PORTRAIT_MIME_TYPES.has(input.mimeType.toLowerCase())) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage:
        'Unsupported image MIME type. Allowed types: JPEG, PNG, WebP, AVIF. SVG and HTML are rejected.',
    });
  }
  if (input.byteSize <= 0 || input.byteSize > MAX_MEDIA_BYTES) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Media size must be between 1 byte and 5 MB.',
    });
  }
  if (
    input.width < MIN_MEDIA_DIMENSION ||
    input.height < MIN_MEDIA_DIMENSION ||
    input.width > MAX_MEDIA_DIMENSION ||
    input.height > MAX_MEDIA_DIMENSION
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Image dimensions must be between 200x200 and 4000x4000 pixels.',
    });
  }
  if (!input.altEn.trim() || !input.altTe.trim()) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Media asset requires bilingual English and Telugu alt descriptions.',
    });
  }

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const created = await repos.consultantGovernance.registerManagedMediaAsset({
        assetKey: input.assetKey.trim(),
        objectKey: input.objectKey?.trim() || null,
        category: input.category.trim(),
        mimeType: input.mimeType.toLowerCase(),
        byteSize: input.byteSize,
        width: input.width,
        height: input.height,
        altEn: input.altEn.trim(),
        altTe: input.altTe.trim(),
        provenance: input.provenance.trim() || 'hospital_media_governance',
        consentApproved: input.consentApproved,
        publicationEligible: input.publicationEligible && input.consentApproved,
        storageProviderStatus: input.objectKey ? 'uploaded' : 'storage_unavailable',
        createdByStaffId: input.caller.staff.id,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'media.asset_registered',
        resourceType: 'media_asset',
        resourceId: created.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          assetKey: created.assetKey,
          mimeType: created.mimeType,
          storageProviderStatus: created.storageProviderStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return created;
    },
  );
}

export async function listSpecialitiesForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<AdminSpecialityGovernanceDTO>> {
  requireStaffPermission(input.caller, 'specialities.read', input.correlationId);
  return uow.getReadRepositories().consultantGovernance.listSpecialitiesGovernance();
}

export async function getSpecialityDetailForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly specialityId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<AdminSpecialityGovernanceDTO> {
  requireStaffPermission(input.caller, 'specialities.read', input.correlationId);
  const spec = await uow
    .getReadRepositories()
    .consultantGovernance.findSpecialityGovernanceById(input.specialityId);
  if (!spec) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Speciality ${input.specialityId} not found.`,
    });
  }
  return spec;
}

export async function updateSpecialityGovernanceByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly name?: LocalizedText;
    readonly summary?: LocalizedText;
    readonly displayOrder?: number;
    readonly appointmentRequestEligible?: boolean;
    readonly headline?: LocalizedText | null;
    readonly introduction?: ReadonlyArray<LocalizedText>;
    readonly approvedServices?: ReadonlyArray<LocalizedText>;
    readonly faqs?: ReadonlyArray<{
      readonly id: string;
      readonly question: LocalizedText;
      readonly answer: LocalizedText;
    }>;
    readonly heroImageAssetId?: string | null;
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AdminSpecialityGovernanceDTO> {
  requireStaffPermission(input.caller, 'specialities.write', input.correlationId);
  assertBilingualPair(input.name, 'Speciality name', input.correlationId);
  assertBilingualPair(input.summary, 'Speciality summary', input.correlationId);
  assertBilingualPair(input.headline, 'Speciality headline', input.correlationId);

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const updated = await repos.consultantGovernance.updateSpecialityGovernance({
        specialityId: input.specialityId,
        expectedVersion: input.expectedVersion,
        name: input.name,
        summary: input.summary,
        displayOrder: input.displayOrder,
        appointmentRequestEligible: input.appointmentRequestEligible,
        headline: input.headline,
        introduction: input.introduction,
        approvedServices: input.approvedServices,
        faqs: input.faqs,
        heroImageAssetId: input.heroImageAssetId,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        resetMedicalReview: true,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'speciality.content_updated',
        resourceType: 'speciality',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          slug: updated.slug,
          medicalReviewStatus: updated.medicalReviewStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}

export async function reviewSpecialityClinicalContentByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly decision: 'approve' | 'reject';
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminSpecialityGovernanceDTO> {
  requireStaffPermission(input.caller, 'medical_content.review', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const updated =
        await repos.consultantGovernance.reviewSpecialityClinicalContent({
          specialityId: input.specialityId,
          expectedVersion: input.expectedVersion,
          verificationStatus:
            input.decision === 'approve' ? 'verified' : 'provisional',
          medicalReviewStatus:
            input.decision === 'approve' ? 'reviewed' : 'pending_medical_review',
          reviewedByStaffId: input.caller.staff.id,
          reviewedAt: now,
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'speciality.clinical_reviewed',
        resourceType: 'speciality',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          slug: updated.slug,
          verificationStatus: updated.verificationStatus,
          medicalReviewStatus: updated.medicalReviewStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}

export async function publishSpecialityByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly publish: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminSpecialityGovernanceDTO> {
  requireStaffPermission(input.caller, 'specialities.publish', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const current =
        await repos.consultantGovernance.findSpecialityGovernanceById(
          input.specialityId,
        );
      if (!current) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Speciality ${input.specialityId} not found.`,
        });
      }

      if (
        input.publish &&
        (current.verificationStatus !== 'verified' ||
          current.medicalReviewStatus !== 'reviewed')
      ) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Medical review sign-off by authorised reviewer is required before publishing speciality medical copy.',
        });
      }

      const nextSpec =
        await repos.consultantGovernance.publishSpecialityGovernance({
          specialityId: input.specialityId,
          expectedVersion: input.expectedVersion,
          publicationStatus: input.publish ? 'published' : 'unpublished',
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: input.publish ? 'speciality.published' : 'speciality.unpublished',
        resourceType: 'speciality',
        resourceId: nextSpec.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          slug: nextSpec.slug,
          publicationStatus: nextSpec.publicationStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `${input.publish ? 'SpecialityPublished' : 'SpecialityUnpublished'}:${nextSpec.id}:v${nextSpec.version}`,
        eventType: input.publish ? 'SpecialityPublished' : 'SpecialityUnpublished',
        aggregateType: 'speciality',
        aggregateId: nextSpec.id,
        channel: 'internal_desk',
        payload: {
          resourceType: 'speciality',
          resourceId: nextSpec.id,
          slug: nextSpec.slug,
          action: input.publish ? 'published' : 'unpublished',
          approvedPublicSummary: { name: nextSpec.name },
          publishedAtIso: now.toISOString(),
        },
        correlationId: input.correlationId,
      });

      return nextSpec;
    },
  );

  await revalidatePublicHospitalPages({
    specialitySlug: updated.slug,
    tags: [PUBLIC_CACHE_TAGS.specialities, PUBLIC_CACHE_TAGS.consultants],
  });

  return updated;
}
