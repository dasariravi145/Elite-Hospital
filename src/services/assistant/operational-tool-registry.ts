import 'server-only';
import { z } from 'zod';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type {
  AssistantConsultantCardDTO,
  AssistantIntentCode,
  AssistantSpecialityCardDTO,
  ConversationActionCode,
  ConversationCitationDTO,
} from '@/domain/assistant/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  readPublicFacilitiesFromUow,
  readPublicHospitalFactsFromUow,
} from '@/services/admin/public-cms-live-service';
import { evaluateAppointmentAvailability } from '@/services/appointments/appointment-availability-service';
import { toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { specialitySlugSchema } from '@/validation/appointment';

export const AUTHORIZED_TOOL_NAMES = [
  'GetApprovedHospitalFacts',
  'GetPublishedSpecialities',
  'GetPublishedConsultants',
  'GetApprovedConsultantInformation',
  'GetAppointmentRequestConfiguration',
  'GetApprovedConsultationAvailability',
  'GetApprovedContactInformation',
  'GetApprovedPublicFAQ',
] as const;

export type AuthorizedToolName = (typeof AUTHORIZED_TOOL_NAMES)[number];

const toolQueryInputSchema = z
  .object({
    specialitySlug: specialitySlugSchema.optional(),
    consultantSlug: z.string().trim().max(120).optional(),
    locale: z.enum(['en', 'te']).default('en'),
  })
  .strict();

export interface OperationalToolExecutionResult {
  readonly toolName: AuthorizedToolName;
  readonly summaryText: string;
  readonly isCompleteAnswer: boolean;
  readonly citations: ReadonlyArray<ConversationCitationDTO>;
  readonly suggestedActions: ReadonlyArray<ConversationActionCode>;
  readonly consultantCards?: ReadonlyArray<AssistantConsultantCardDTO>;
  readonly specialityCards?: ReadonlyArray<AssistantSpecialityCardDTO>;
  readonly verificationNotes: ReadonlyArray<{
    readonly status: VerificationStatus;
    readonly label: string;
  }>;
  readonly requiresHumanHandover: boolean;
}

/**
 * Restricted server-side read-only operational tool dispatcher.
 * Never exposes SQL, HTTP, filesystem, private patient data, or booking mutations.
 */
export async function executeAuthorizedOperationalLookup(input: {
  readonly uow: UnitOfWorkManager;
  readonly intent: AssistantIntentCode;
  readonly locale: Locale;
  readonly specialitySlug: SpecialitySlug | null;
  readonly consultantSlug: string | null;
  readonly now?: Date;
}): Promise<OperationalToolExecutionResult | null> {
  const parsed = toolQueryInputSchema.parse({
    ...(input.specialitySlug ? { specialitySlug: input.specialitySlug } : {}),
    ...(input.consultantSlug ? { consultantSlug: input.consultantSlug } : {}),
    locale: input.locale,
  });
  const locale = parsed.locale;
  const now = input.now ?? new Date();
  const repos = input.uow.getReadRepositories();

  if (
    input.intent === 'MEDICAL_SPECIALITIES' &&
    parsed.specialitySlug
  ) {
    const dbSpec = await repos.specialities.findBySlug(parsed.specialitySlug);
    const regSpec = SPECIALITIES_REGISTRY.find((s) => s.slug === parsed.specialitySlug);
    const specName = dbSpec?.name[locale] ?? regSpec?.name[locale];
    const specSummary = dbSpec?.summary[locale] ?? regSpec?.summary[locale];
    if (!specName || !specSummary) return null;

    const status = dbSpec?.verificationStatus ?? regSpec?.verification.verificationStatus ?? 'provisional';
    const text =
      locale === 'te'
        ? `${specName}: ${specSummary} మీరు /specialities/${parsed.specialitySlug} వద్ద మరిన్ని వివరాలు చూడవచ్చు లేదా /appointments ద్వారా సంప్రదింపు అభ్యర్థించవచ్చు.`
        : `${specName} at Elite Hospital: ${specSummary} You can review department details at /specialities/${parsed.specialitySlug} or request an outpatient consultation via /appointments.`;

    return {
      toolName: 'GetPublishedSpecialities',
      summaryText: text,
      isCompleteAnswer: true,
      citations: [
        {
          citationId: 'C1',
          sourceTitle: specName,
          sectionTitle: 'Published Speciality Department',
          publicUrl: `/specialities/${parsed.specialitySlug}`,
          verifiedAtIso: null,
          contentType: 'speciality_profile',
        },
      ],
      suggestedActions: ['BOOK_APPOINTMENT', 'VIEW_CONSULTANTS', 'VIEW_SPECIALITIES'],
      specialityCards: [
        {
          slug: parsed.specialitySlug,
          name: dbSpec?.name ?? regSpec!.name,
          summary: dbSpec?.summary ?? regSpec!.summary,
          verificationStatus: status,
          appointmentRequestEligible: dbSpec?.appointmentRequestEligible ?? true,
          detailHref: `/specialities/${parsed.specialitySlug}`,
          bookAppointmentHref: `/appointments?speciality=${parsed.specialitySlug}`,
        },
      ],
      verificationNotes:
        status === 'provisional'
          ? [{ status: 'provisional', label: 'Department profile awaiting clinical audit' }]
          : [],
      requiresHumanHandover: false,
    };
  }

  if (
    input.intent === 'CONSULTANT_INFORMATION' ||
    input.intent === 'CONSULTANT_AVAILABILITY'
  ) {
    const published = await repos.consultants.listPublished({ limit: 50, offset: 0 });
    const targetDoc = parsed.consultantSlug
      ? published.find((c) => c.slug === parsed.consultantSlug)
      : null;

    if (targetDoc) {
      const schedules = await repos.consultantSchedules.findApprovedByConsultant(
        targetDoc.id,
      );
      const displayName = targetDoc.approvedTitle
        ? `${targetDoc.approvedTitle} ${targetDoc.fullName}`
        : targetDoc.fullName;

      let availabilityNotice =
        schedules.length > 0
          ? `${schedules.length} regular OPD schedule rule(s) on file.`
          : 'Consultant-specific OPD schedule slots are confirmed by reception.';

      if (input.intent === 'CONSULTANT_AVAILABILITY') {
        const spec = await repos.specialities.findById(targetDoc.primarySpecialityId);
        if (spec) {
          const tomorrow = new Date(now.getTime() + 86_400_000);
          const avail = await evaluateAppointmentAvailability(
            {
              specialitySlug: spec.slug,
              consultantId: targetDoc.id,
              preferredDate: toHospitalIsoDate(tomorrow),
              preferredSession: 'MORNING',
            },
            input.uow,
          );
          availabilityNotice = avail.reasonSummary;
        }
      }

      const primarySpec = await repos.specialities.findById(
        targetDoc.primarySpecialityId,
      );

      const feeText =
        targetDoc.feeApproved && targetDoc.consultationFeeMinorUnits !== null
          ? ` Consultation fee: INR ${Math.round(targetDoc.consultationFeeMinorUnits / 100)}.`
          : '';

      const text =
        locale === 'te'
          ? `${displayName}${targetDoc.designation?.te ? ` (${targetDoc.designation.te})` : ''} — విద్యార్హతలు: ${targetDoc.qualifications}. ${availabilityNotice} నిర్ధారిత అపాయింట్‌మెంట్ కోసం /appointments లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} ఉపయోగించండి.`
          : `${displayName}${targetDoc.designation?.en ? ` (${targetDoc.designation.en})` : ''}, Qualifications: ${targetDoc.qualifications}.${feeText} ${availabilityNotice} Submit a consultation request at /appointments or call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;

      return {
        toolName:
          input.intent === 'CONSULTANT_AVAILABILITY'
            ? 'GetApprovedConsultationAvailability'
            : 'GetApprovedConsultantInformation',
        summaryText: text,
        isCompleteAnswer: true,
        citations: [
          {
            citationId: 'C1',
            sourceTitle: displayName,
            sectionTitle: 'Verified Consultant Profile',
            publicUrl: `/doctors/${targetDoc.slug}`,
            verifiedAtIso: null,
            contentType: 'consultant_profile',
          },
        ],
        suggestedActions: ['BOOK_APPOINTMENT', 'VIEW_CONSULTANTS', 'CONTACT_HOSPITAL'],
        consultantCards: [
          {
            id: targetDoc.id,
            slug: targetDoc.slug,
            fullName: targetDoc.fullName,
            approvedTitle: targetDoc.approvedTitle,
            designation: targetDoc.designation,
            primarySpecialitySlug: primarySpec?.slug ?? null,
            primarySpecialityName: primarySpec?.name ?? null,
            qualifications: targetDoc.qualifications,
            portraitAssetKey: targetDoc.portraitAssetKey,
            verificationStatus: targetDoc.verificationStatus,
            appointmentRequestEligible: targetDoc.appointmentRequestEligible,
            profileHref: `/doctors/${targetDoc.slug}`,
            bookAppointmentHref: primarySpec
              ? `/appointments?speciality=${primarySpec.slug}&consultant=${targetDoc.slug}`
              : `/appointments?consultant=${targetDoc.slug}`,
          },
        ],
        verificationNotes:
          targetDoc.verificationStatus === 'provisional'
            ? [{ status: 'provisional', label: 'Consultant directory entry' }]
            : [],
        requiresHumanHandover: input.intent === 'CONSULTANT_AVAILABILITY',
      };
    }

    if (published.length === 0) {
      const text =
        locale === 'te'
          ? `ధృవీకరించబడిన వైద్యుల వ్యక్తిగత జాబితా ఇంకా ఆన్‌లైన్‌లో ప్రచురించబడలేదు. దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌కు కాల్ చేసి అందుబాటులో ఉన్న వైద్యుల వివరాలను తెలుసుకోండి.`
          : `Individual verified consultant rosters and live slot schedules are not yet published online. Please call Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} (Mon–Sat) to confirm the right consultant for your visit.`;

      return {
        toolName: 'GetPublishedConsultants',
        summaryText: text,
        isCompleteAnswer: true,
        citations: [
          {
            citationId: 'C1',
            sourceTitle: 'Elite Hospital Consultants Directory',
            sectionTitle: 'Doctor Roster Verification Notice',
            publicUrl: '/doctors',
            verifiedAtIso: null,
            contentType: 'hospital_directory',
          },
        ],
        suggestedActions: ['VIEW_CONSULTANTS', 'BOOK_APPOINTMENT', 'CONTACT_HOSPITAL'],
        verificationNotes: [],
        requiresHumanHandover: true,
      };
    }
  }

  if (input.intent === 'FACILITY_INFORMATION') {
    const [dbFacilities, dbFacts] = await Promise.all([
      readPublicFacilitiesFromUow(input.uow),
      readPublicHospitalFactsFromUow(input.uow),
    ]);
    const capFact = dbFacts.find(
      (f) => f.factKey === 'hospital_capacity_and_facilities_summary',
    );
    if (dbFacilities.length === 0 && !capFact) {
      const text =
        locale === 'te'
          ? `డైరెక్టరీ సమాచారం (ప్రాథమిక అంచనా): ఎలైట్ హాస్పిటల్‌లో ${HOSPITAL_CONFIG.capacity.totalHospitalBeds.value} పడకలు, ${HOSPITAL_CONFIG.capacity.icuBeds.value} ఐసీయూ (ICU) పడకలు, ఎక్స్-రే మరియు ఫార్మసీ వసతులు జాబితా చేయబడ్డాయి. ప్రస్తుత అందుబాటు కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
          : `Listed directory facilities (provisional pending formal management verification): ${HOSPITAL_CONFIG.capacity.totalHospitalBeds.value} hospital beds, ${HOSPITAL_CONFIG.capacity.icuBeds.value} ICU beds, X-ray imaging, and pharmacy support. Dedicated 24-hour emergency services are not verified online—please confirm specific facility availability at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;
      return {
        toolName: 'GetApprovedHospitalFacts',
        summaryText: text,
        isCompleteAnswer: true,
        citations: [
          {
            citationId: 'C1',
            sourceTitle: 'Hospital Facilities & Capacity Overview',
            sectionTitle: 'Listed Infrastructure (Provisional)',
            publicUrl: '/facilities',
            verifiedAtIso: null,
            contentType: 'hospital_facility',
          },
        ],
        suggestedActions: ['CONTACT_HOSPITAL', 'BOOK_APPOINTMENT'],
        verificationNotes: [
          {
            status: 'provisional',
            label: 'Supplied directory figures pending verification',
          },
        ],
        requiresHumanHandover: false,
      };
    }
  }

  if (input.intent === 'ONLINE_CONSULTATION_ENQUIRY') {
    const settings = await repos.hospitalSettings.getByHospitalKey('elite-hospital-tirupati');
    const onlineEnabled = settings?.onlineConsultationEnabled ?? false;
    const text = onlineEnabled
      ? locale === 'te'
        ? `ఆన్‌లైన్ సంప్రదింపు అభ్యర్థన ఎంపిక /appointments లో అందుబాటులో ఉంది. మరిన్ని వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
        : `Online consultation request options are configured for eligible departments via /appointments, subject to reception confirmation.`
      : locale === 'te'
        ? `ప్రస్తుతం ఆన్‌లైన్ వీడియో సంప్రదింపులు స్వయంచాలకంగా నిర్ధారించబడవు. ఆన్‌లైన్ సంప్రదింపు లభ్యత కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌ను సంప్రదించండి.`
        : `Online video consultation requests are not currently enabled for self-service booking. Please call hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} to enquire about consultant availability.`;
    return {
      toolName: 'GetAppointmentRequestConfiguration',
      summaryText: text,
      isCompleteAnswer: true,
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Consultation Request Configuration',
          sectionTitle: 'Online & In-Person Consultation Policy',
          publicUrl: '/appointments',
          verifiedAtIso: null,
          contentType: 'appointment_request_policy',
        },
      ],
      suggestedActions: ['ONLINE_CONSULTATION_ENQUIRY', 'CONTACT_HOSPITAL'],
      verificationNotes: [],
      requiresHumanHandover: !onlineEnabled,
    };
  }

  return null;
}
