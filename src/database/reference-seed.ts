import 'server-only';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  ACCESSIBILITY_DOCUMENT,
  PRIVACY_POLICY_DOCUMENT,
  TERMS_CONDITIONS_DOCUMENT,
} from '@/content/legal';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { TREATMENTS_AND_SERVICES_REGISTRY } from '@/content/treatments';
import type { DatabaseClient } from '@/database/client';
import {
  hospitalSettings,
  legalDocumentVersions,
  specialities,
  treatments,
} from '@/database/schema';

export interface ReferenceSeedPlan {
  readonly hospitalKey: string;
  readonly specialitySlugs: ReadonlyArray<string>;
  readonly treatmentSlugs: ReadonlyArray<string>;
  readonly legalDocuments: ReadonlyArray<{
    documentType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility';
    versionTag: string;
    approvalStatus: 'draft' | 'pending_review' | 'approved';
  }>;
}

/**
 * Non-destructive reference-data definitions derived solely from verified/supplied
 * central configuration registries.
 * Never seeds fictional patients, consultants, schedules, fees, appointments, or admin users.
 */
export function buildReferenceSeedPlan(): ReferenceSeedPlan {
  return {
    hospitalKey: 'elite-hospital-tirupati',
    specialitySlugs: SPECIALITIES_REGISTRY.map((item) => item.slug),
    treatmentSlugs: TREATMENTS_AND_SERVICES_REGISTRY.filter(
      (item) => item.category === 'procedure',
    ).map((item) => item.slug),
    legalDocuments: [
      {
        documentType: PRIVACY_POLICY_DOCUMENT.documentType,
        versionTag: PRIVACY_POLICY_DOCUMENT.version,
        approvalStatus: 'pending_review',
      },
      {
        documentType: TERMS_CONDITIONS_DOCUMENT.documentType,
        versionTag: TERMS_CONDITIONS_DOCUMENT.version,
        approvalStatus: 'pending_review',
      },
      {
        documentType: ACCESSIBILITY_DOCUMENT.documentType,
        versionTag: ACCESSIBILITY_DOCUMENT.version,
        approvalStatus: 'pending_review',
      },
    ],
  };
}

/**
 * Idempotent server-only reference seeding routine reserved for Prompts 26–30 setup.
 * Never executed during build or application startup.
 */
export async function applyNonDestructiveReferenceSeeds(
  db: DatabaseClient,
): Promise<ReferenceSeedPlan> {
  const plan = buildReferenceSeedPlan();

  await db
    .insert(hospitalSettings)
    .values({
      hospitalKey: plan.hospitalKey,
      hospitalName: HOSPITAL_CONFIG.brandName,
      teluguName: HOSPITAL_CONFIG.teluguName,
      taglineEn: HOSPITAL_CONFIG.tagline.en,
      taglineTe: HOSPITAL_CONFIG.tagline.te,
      approvedAddressEn: HOSPITAL_CONFIG.address.formatted.en,
      approvedAddressTe: HOSPITAL_CONFIG.address.formatted.te,
      generalTelephoneDisplay: HOSPITAL_CONFIG.contact.primaryDisplay,
      generalTelephoneE164: HOSPITAL_CONFIG.contact.internationalDisplay.replace(/\s+/g, ''),
      schedulingTimezone: HOSPITAL_CONFIG.timezone,
      generalOpeningInfoEn: HOSPITAL_CONFIG.opdSchedule.operatingDays.en,
      generalOpeningInfoTe: HOSPITAL_CONFIG.opdSchedule.operatingDays.te,
      generalOpdInfoEn: HOSPITAL_CONFIG.opdSchedule.sessions
        .map((s) => `${s.label.en}: ${s.displayRange.en}`)
        .join(' | '),
      generalOpdInfoTe: HOSPITAL_CONFIG.opdSchedule.sessions
        .map((s) => `${s.label.te}: ${s.displayRange.te}`)
        .join(' | '),
      appointmentRequestsEnabled: false,
      onlineConsultationEnabled: false,
      emergencyDepartment24hVerified: HOSPITAL_CONFIG.contact.emergencyServiceAvailable24Hours.value,
      emergencyVerificationNote:
        HOSPITAL_CONFIG.contact.emergencyServiceAvailable24Hours.verification.verificationNote ??
        'General hospital contact only until dedicated 24-hour emergency department confirmation.',
      bookingWindowDays: 30,
      bookingConfiguration: {
        allowUnknownScheduleRequests: true,
        requireApprovedPrivacyVersion: true,
        duplicateCooldownMinutes: 60,
      },
      verificationStatus: 'provisional',
      sourceReference: HOSPITAL_CONFIG.address.verification.sourceReference,
    })
    .onConflictDoNothing({ target: hospitalSettings.hospitalKey });

  for (const spec of SPECIALITIES_REGISTRY) {
    await db
      .insert(specialities)
      .values({
        slug: spec.slug,
        nameEn: spec.name.en,
        nameTe: spec.name.te,
        summaryEn: spec.summary.en,
        summaryTe: spec.summary.te,
        displayOrder: spec.order,
        verificationStatus: spec.verification.verificationStatus,
        publicationStatus: 'published',
        appointmentRequestEligible: false,
        isActive: true,
        sourceReference: spec.verification.sourceReference,
      })
      .onConflictDoNothing({ target: specialities.slug });
  }

  let orderIndex = 1;
  for (const item of TREATMENTS_AND_SERVICES_REGISTRY) {
    if (item.category !== 'procedure') {
      continue;
    }
    await db
      .insert(treatments)
      .values({
        slug: item.slug,
        nameEn: item.name.en,
        nameTe: item.name.te,
        shortDescriptionEn: item.summary.en,
        shortDescriptionTe: item.summary.te,
        displayOrder: orderIndex,
        isActive: true,
        publicationStatus: 'published',
        verificationStatus: item.verification.verificationStatus,
        sourceReference: item.verification.sourceReference,
      })
      .onConflictDoNothing({ target: treatments.slug });
    orderIndex += 1;
  }

  for (const doc of plan.legalDocuments) {
    await db
      .insert(legalDocumentVersions)
      .values({
        documentType: doc.documentType,
        versionTag: doc.versionTag,
        approvalStatus: doc.approvalStatus,
        contentChecksum: '0000000000000000000000000000000000000000000000000000000000000000',
      })
      .onConflictDoNothing({
        target: [legalDocumentVersions.documentType, legalDocumentVersions.versionTag],
      });
  }

  return plan;
}
