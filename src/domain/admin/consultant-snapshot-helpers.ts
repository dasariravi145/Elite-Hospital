import type {
  AdminSpecialityGovernanceDTO,
  ConsultantConsultationFeeEntity,
  ConsultantOperationalStatus,
  ConsultantQualificationGovernanceEntity,
  ConsultantRegistrationVerificationState,
} from '@/domain/admin/consultant-types';
import type {
  ConsultantEntity,
  ConsultationTypeCode,
  SpecialityEntity,
} from '@/domain/appointments/types';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export function buildPublicPreviewDtoFromParts(params: {
  readonly id: string;
  readonly slug: string;
  readonly fullName: string;
  readonly approvedTitle: string | null;
  readonly designation: LocalizedText | null;
  readonly primarySpecialitySlug: SpecialitySlug;
  readonly additionalSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  readonly qualifications: ReadonlyArray<ConsultantQualificationGovernanceEntity>;
  readonly qualificationsSummary: string;
  readonly registrationDisplayApproved: boolean;
  readonly registrationVerificationState: ConsultantRegistrationVerificationState;
  readonly registrationNumber: string | null;
  readonly registrationAuthority: string | null;
  readonly lastVerifiedAt: Date | null;
  readonly biography: LocalizedText | null;
  readonly clinicalInterests: ReadonlyArray<LocalizedText>;
  readonly verifiedYearsOfExperience: number | null;
  readonly languagesSpoken: ReadonlyArray<Locale>;
  readonly portraitConsentApproved: boolean;
  readonly portraitAssetKey: string | null;
  readonly consultationTypes: ReadonlyArray<ConsultationTypeCode>;
  readonly fees: ReadonlyArray<ConsultantConsultationFeeEntity>;
  readonly generalConsultationSchedule: LocalizedText | null;
  readonly operationalStatus: ConsultantOperationalStatus;
  readonly appointmentRequestEligible: boolean;
  readonly onlineConsultationEligible: boolean;
  readonly displayOrder: number;
}): ConsultantPublicDTO {
  const displayName = params.approvedTitle
    ? `${params.approvedTitle} ${params.fullName}`.trim()
    : params.fullName;

  const approvedQualifications = params.qualifications
    .filter((q) => q.approvedForPublic && q.verificationStatus === 'verified')
    .map((q) => ({
      degreeName: q.degreeName,
      institution: q.institution ?? undefined,
      completionYear: q.completionYear ?? undefined,
      trainingNote: q.trainingNote ?? undefined,
    }));

  const approvedFees = params.fees
    .filter((f) => f.approvedForPublic && f.approvalStatus === 'approved')
    .map((f) => ({
      amountMinorUnits: f.amountMinorUnits,
      currency: 'INR' as const,
      consultationType: f.consultationType,
      effectiveDate: f.effectiveStartDate,
    }));

  return {
    id: params.id,
    slug: params.slug,
    displayName,
    fullName: params.fullName,
    approvedTitle: params.approvedTitle ?? undefined,
    designation: params.designation ?? undefined,
    primarySpecialitySlug: params.primarySpecialitySlug,
    additionalSpecialitySlugs: [...params.additionalSpecialitySlugs],
    qualifications: approvedQualifications,
    qualificationsSummary: params.qualificationsSummary,
    registration:
      params.registrationDisplayApproved &&
      params.registrationVerificationState === 'VERIFIED' &&
      params.registrationNumber &&
      params.registrationAuthority
        ? {
            registrationNumber: params.registrationNumber,
            registrationAuthority: params.registrationAuthority,
            lastVerifiedAt: params.lastVerifiedAt?.toISOString() ?? null,
          }
        : undefined,
    biography: params.biography ?? undefined,
    clinicalInterests: [...params.clinicalInterests],
    verifiedYearsOfExperience: params.verifiedYearsOfExperience ?? undefined,
    languagesSpoken: [...params.languagesSpoken],
    portraitAssetId:
      params.portraitConsentApproved && params.portraitAssetKey
        ? params.portraitAssetKey
        : undefined,
    consultationTypes: [...params.consultationTypes],
    approvedFees,
    generalConsultationSchedule: params.generalConsultationSchedule ?? undefined,
    availabilityStatus:
      params.operationalStatus === 'TEMPORARILY_UNAVAILABLE'
        ? 'temporarily_unavailable'
        : params.appointmentRequestEligible
          ? 'requires_confirmation'
          : 'schedule_unavailable',
    appointmentRequestEligible: params.appointmentRequestEligible,
    onlineConsultationEligible: params.onlineConsultationEligible,
    displayOrder: params.displayOrder,
    isVerified: true,
    lastVerifiedAt: params.lastVerifiedAt?.toISOString() ?? null,
  };
}

export function buildSpecialityGovernanceDto(
  sp: SpecialityEntity,
  consultants: ReadonlyArray<ConsultantEntity>,
  gov: {
    readonly specialityAssignments: ReadonlyArray<{
      readonly consultantId: string;
      readonly specialityId: string;
      readonly isPrimary: boolean;
      readonly relationshipStatus: 'ACTIVE' | 'INACTIVE';
    }>;
    readonly specialityMeta: Record<
      string,
      {
        readonly headline: LocalizedText | null;
        readonly introduction: LocalizedText[];
        readonly approvedServices: LocalizedText[];
        readonly faqs: Array<{ id: string; question: LocalizedText; answer: LocalizedText }>;
        readonly heroImageAssetId: string | null;
        readonly seoTitle: LocalizedText | null;
        readonly seoDescription: LocalizedText | null;
        readonly medicalReviewStatus: 'pending_medical_review' | 'reviewed';
        readonly reviewedByStaffId: string | null;
        readonly lastReviewedAt: Date | null;
        readonly version: number;
      }
    >;
  },
): AdminSpecialityGovernanceDTO {
  const meta = gov.specialityMeta[sp.id];
  const assignedMap = new Map<
    string,
    {
      consultantId: string;
      displayName: string;
      isPrimary: boolean;
      verificationStatus: ConsultantEntity['verificationStatus'];
      publicationStatus: ConsultantEntity['publicationStatus'];
    }
  >();

  for (const c of consultants) {
    if (c.primarySpecialityId === sp.id || c.additionalSpecialityIds.includes(sp.id)) {
      assignedMap.set(c.id, {
        consultantId: c.id,
        displayName: c.approvedTitle ? `${c.approvedTitle} ${c.fullName}`.trim() : c.fullName,
        isPrimary: c.primarySpecialityId === sp.id,
        verificationStatus: c.verificationStatus,
        publicationStatus: c.publicationStatus,
      });
    }
  }
  for (const link of gov.specialityAssignments) {
    if (link.specialityId === sp.id && link.relationshipStatus === 'ACTIVE') {
      const c = consultants.find((item) => item.id === link.consultantId);
      if (c) {
        assignedMap.set(c.id, {
          consultantId: c.id,
          displayName: c.approvedTitle ? `${c.approvedTitle} ${c.fullName}`.trim() : c.fullName,
          isPrimary: link.isPrimary,
          verificationStatus: c.verificationStatus,
          publicationStatus: c.publicationStatus,
        });
      }
    }
  }

  return {
    id: sp.id,
    slug: sp.slug,
    name: sp.name,
    summary: sp.summary,
    displayOrder: sp.displayOrder,
    verificationStatus: sp.verificationStatus,
    publicationStatus: sp.publicationStatus,
    appointmentRequestEligible: sp.appointmentRequestEligible,
    isActive: sp.isActive,
    headline: meta?.headline ?? null,
    introduction: meta?.introduction ?? [],
    approvedServices: meta?.approvedServices ?? [],
    faqs: meta?.faqs ?? [],
    heroImageAssetId: meta?.heroImageAssetId ?? null,
    seo: {
      title: meta?.seoTitle ?? null,
      description: meta?.seoDescription ?? null,
    },
    medicalReviewStatus:
      meta?.medicalReviewStatus ??
      (sp.verificationStatus === 'verified' ? 'reviewed' : 'pending_medical_review'),
    reviewedByStaffId: meta?.reviewedByStaffId ?? null,
    lastReviewedAtIso: meta?.lastReviewedAt?.toISOString() ?? null,
    assignedConsultantCount: assignedMap.size,
    assignedConsultants: Array.from(assignedMap.values()),
    version: meta?.version ?? 1,
  };
}
