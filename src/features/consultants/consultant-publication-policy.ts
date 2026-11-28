import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { formatINR } from '@/lib/formatting';
import type {
  ConsultantDomainRecord,
  ConsultantLanguageCode,
  ConsultantPublicDTO,
  PublicConsultantFee,
  PublicConsultantQualification,
  PublicConsultantRegistration,
} from '@/types/consultants';
import type { ConsultantProfileRecord, SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

const APPROVED_SPECIALITY_SLUGS: ReadonlySet<SpecialitySlug> = new Set(
  SPECIALITIES_REGISTRY.map((item) => item.slug),
);

const LANGUAGE_LABELS: Record<ConsultantLanguageCode, { en: string; te: string }> = {
  en: { en: 'English', te: 'ఇంగ్లీష్ (English)' },
  te: { en: 'Telugu', te: 'తెలుగు' },
  hi: { en: 'Hindi', te: 'హిందీ' },
  ta: { en: 'Tamil', te: 'తమిళం' },
  kn: { en: 'Kannada', te: 'కన్నడ' },
};

export interface ConsultantPublicationCheckOptions {
  allowDevPreviewFixture?: boolean;
}

/**
 * Central Consultant Publication & Verification Policy.
 * Requires verified consultant identity, active hospital status, published state,
 * approved speciality association, and documented field approvals before exposure.
 */
export function isConsultantApprovedAndPublished(
  record: ConsultantDomainRecord,
  options: ConsultantPublicationCheckOptions = {},
): boolean {
  const isProd = process.env.NODE_ENV === 'production';

  if (record.isTestFixture) {
    if (isProd || !options.allowDevPreviewFixture) {
      return false;
    }
  }

  if (!record.isActive) {
    return false;
  }

  if (record.verificationState !== 'verified') {
    return false;
  }

  if (record.publicationState !== 'published') {
    return false;
  }

  if (!APPROVED_SPECIALITY_SLUGS.has(record.primarySpecialitySlug)) {
    return false;
  }

  const { approvals } = record;
  if (
    !approvals.identityApproved ||
    !approvals.hospitalAssociationApproved ||
    !approvals.specialityApproved ||
    !approvals.designationApproved ||
    !approvals.qualificationsApproved
  ) {
    return false;
  }

  return true;
}

/**
 * Formats approved consultation fees stored as INR minor units (paise).
 * Returns null if the fee is missing or zero so unknown charges are never shown as ₹0.
 */
export function formatConsultationFeeMinorUnits(
  amountMinorUnits?: number | null,
): string | null {
  if (typeof amountMinorUnits !== 'number' || !Number.isFinite(amountMinorUnits)) {
    return null;
  }
  if (amountMinorUnits <= 0) {
    return null;
  }

  const wholeRupees = Math.round(amountMinorUnits / 100);
  if (wholeRupees <= 0) {
    return null;
  }

  return formatINR(wholeRupees);
}

export function getConsultantLanguageLabel(
  code: ConsultantLanguageCode,
  locale: Locale = 'en',
): string {
  return LANGUAGE_LABELS[code]?.[locale] ?? code.toUpperCase();
}

/**
 * Strips private administrative fields and unapproved public attributes before returning
 * a consultant record to Server/Client UI components, metadata builders, or sitemaps.
 */
export function toConsultantPublicDTO(
  record: ConsultantDomainRecord,
  options: ConsultantPublicationCheckOptions = {},
): ConsultantPublicDTO | null {
  if (!isConsultantApprovedAndPublished(record, options)) {
    return null;
  }

  const displayName = record.approvedTitle
    ? `${record.approvedTitle} ${record.fullName}`.trim()
    : record.fullName;

  const approvedAdditionalSpecialities = record.additionalSpecialitySlugs.filter(
    (slug) => slug !== record.primarySpecialitySlug && APPROVED_SPECIALITY_SLUGS.has(slug),
  );

  const approvedQualifications: PublicConsultantQualification[] = record.qualifications
    .filter((entry) => entry.approvedForPublic && entry.verificationStatus === 'verified')
    .map((entry) => ({
      degreeName: entry.degreeName,
      institution: entry.institution,
      completionYear: entry.completionYear,
      trainingNote: entry.trainingNote,
    }));

  const publicRegistration: PublicConsultantRegistration | undefined =
    record.approvals.registrationApproved &&
    record.registration.displayApproved &&
    record.registration.verificationStatus === 'verified' &&
    record.registration.registrationNumber &&
    record.registration.registrationAuthority
      ? {
          registrationNumber: record.registration.registrationNumber,
          registrationAuthority: record.registration.registrationAuthority,
          publicVerificationReference: record.registration.publicVerificationReference,
          lastVerifiedAt: record.registration.lastVerifiedAt,
        }
      : undefined;

  const approvedConsultationTypes = record.consultationTypes.filter((type) =>
    type === 'online' ? record.onlineConsultationEligible : true,
  );

  const approvedFees: PublicConsultantFee[] = record.approvals.feeApproved
    ? record.consultationFees
        .filter(
          (fee) =>
            fee.displayApproved &&
            fee.approvalStatus === 'approved' &&
            typeof fee.amountMinorUnits === 'number' &&
            fee.amountMinorUnits > 0 &&
            (fee.consultationType !== 'online' || record.onlineConsultationEligible),
        )
        .map((fee) => ({
          amountMinorUnits: fee.amountMinorUnits as number,
          currency: 'INR',
          consultationType: fee.consultationType,
          effectiveDate: fee.effectiveDate,
        }))
    : [];

  return {
    id: record.id,
    slug: record.slug,
    displayName,
    fullName: record.fullName,
    approvedTitle: record.approvedTitle,
    designation: record.approvals.designationApproved ? record.designation : undefined,
    primarySpecialitySlug: record.primarySpecialitySlug,
    additionalSpecialitySlugs: approvedAdditionalSpecialities,
    qualifications: approvedQualifications,
    qualificationsSummary: record.qualificationsSummary,
    registration: publicRegistration,
    biography: record.approvals.biographyApproved ? record.biography : undefined,
    clinicalInterests: record.clinicalInterests,
    verifiedYearsOfExperience: record.verifiedYearsOfExperience,
    languagesSpoken: record.languagesSpoken,
    portraitAssetId:
      record.approvals.portraitConsentApproved && record.portraitAssetId
        ? record.portraitAssetId
        : undefined,
    consultationTypes:
      approvedConsultationTypes.length > 0 ? approvedConsultationTypes : ['in_person'],
    approvedFees,
    generalConsultationSchedule: record.approvals.scheduleApproved
      ? record.generalConsultationSchedule
      : undefined,
    availabilityStatus: record.availabilityStatus,
    appointmentRequestEligible: record.appointmentRequestEligible,
    onlineConsultationEligible: record.onlineConsultationEligible,
    displayOrder: record.displayOrder,
    isVerified: true,
    lastVerifiedAt: record.adminMetadata.lastVerifiedAt,
    isTestFixture: record.isTestFixture,
  };
}

/**
 * Adapts a verified ConsultantPublicDTO into the existing visual ConsultantProfileRecord
 * contract used by shared Prompt 03/04 components.
 */
export function toLegacyConsultantProfileRecord(
  dto: ConsultantPublicDTO,
): ConsultantProfileRecord {
  const firstInPersonFee = dto.approvedFees.find(
    (fee) => fee.consultationType === 'in_person',
  );

  return {
    id: dto.id,
    slug: dto.slug,
    fullName: dto.displayName,
    designation: dto.designation,
    qualifications:
      dto.qualificationsSummary ??
      (dto.qualifications.length > 0
        ? dto.qualifications.map((q) => q.degreeName).join(', ')
        : undefined),
    registrationNumber: dto.registration?.registrationNumber,
    specialitySlug: dto.primarySpecialitySlug,
    languagesSpoken: dto.languagesSpoken.filter(
      (lang): lang is 'en' | 'te' => lang === 'en' || lang === 'te',
    ),
    consultationScheduleSummary: dto.generalConsultationSchedule,
    consultationFeeInr: firstInPersonFee
      ? Math.round(firstInPersonFee.amountMinorUnits / 100)
      : undefined,
    portraitAssetId: dto.portraitAssetId,
    verification: {
      sourceReference: 'Elite Hospital verified consultant directory',
      verificationStatus: 'verified',
      lastVerifiedAt: dto.lastVerifiedAt,
    },
    isTestFixture: dto.isTestFixture,
  };
}
