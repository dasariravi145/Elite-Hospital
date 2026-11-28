import { z } from 'zod';
import {
  getHospitalWeekday,
  isValidIsoCalendarDate,
} from '@/lib/date-time/hospital-time';
import { normalizeIndianPhone } from '@/lib/formatting';
import type { PublicBookingConfigurationDTO } from '@/lib/api/client-contracts';
import type { Locale } from '@/types/i18n';
import {
  createAppointmentApiBodySchema,
  unicodePatientNameSchema,
} from '@/validation/api-v1';
import { specialitySlugSchema } from '@/validation/appointment';
import { containsAadhaarNumber, indianPhoneSchema, isoDateSchema } from '@/validation/common';
import type {
  AppointmentBookingState,
  BookingStep,
  BookingStepErrorItem,
} from '@/features/appointments/booking-state';

const optionalEmailSchema = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .max(160)
  .optional()
  .or(z.literal(''));

/**
 * Adds a signed count of Gregorian calendar days to a YYYY-MM-DD date string
 * cleanly using UTC midnight arithmetic without local browser timezone drift.
 */
export function addCalendarDaysIso(isoDate: string, offsetDays: number): string {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + offsetDays, 0, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export function isBookingDateWithinHospitalWindow(
  preferredDate: string,
  serverTodayIst: string,
  bookingWindowDays: number,
): boolean {
  if (!isValidIsoCalendarDate(preferredDate) || !isValidIsoCalendarDate(serverTodayIst)) {
    return false;
  }
  if (preferredDate < serverTodayIst) {
    return false;
  }
  const maxIsoDate = addCalendarDaysIso(serverTodayIst, Math.max(1, bookingWindowDays));
  return preferredDate <= maxIsoDate;
}

export interface StepValidationResult {
  readonly valid: boolean;
  readonly errors: ReadonlyArray<BookingStepErrorItem>;
}

/**
 * Validates the active booking step strictly reusing Prompt 10/11 schemas and
 * authoritative Asia/Kolkata server bounds.
 */
export function validateBookingStep(params: {
  readonly step: BookingStep;
  readonly state: AppointmentBookingState;
  readonly config: PublicBookingConfigurationDTO | null;
  readonly serverTodayIst: string;
  readonly locale: Locale;
}): StepValidationResult {
  const { step, state, config, serverTodayIst, locale } = params;
  const isTe = locale === 'te';
  const errors: BookingStepErrorItem[] = [];

  if (step === 1) {
    if (!state.specialitySlug || !specialitySlugSchema.safeParse(state.specialitySlug).success) {
      errors.push({
        field: 'specialitySlug',
        targetStep: 1,
        message: isTe
          ? 'దయచేసి వైద్య విభాగాన్ని ఎంచుకోండి.'
          : 'Please select a medical speciality to continue.',
      });
    }

    if (
      state.consultationType === 'online' &&
      !config?.onlineConsultationEnabled
    ) {
      errors.push({
        field: 'consultationType',
        targetStep: 1,
        message: isTe
          ? 'ఆన్‌లైన్ సంప్రదింపు ప్రస్తుతం ఆమోదించబడలేదు.'
          : 'Online consultation is not currently enabled.',
      });
    }
  }

  if (step === 2) {
    if (!state.preferredDate || !isoDateSchema.safeParse(state.preferredDate).success) {
      errors.push({
        field: 'preferredDate',
        targetStep: 2,
        message: isTe
          ? 'దయచేసి మీకు అనుకూలమైన తేదీని ఎంచుకోండి.'
          : 'Please select a preferred consultation date.',
      });
    } else if (!isValidIsoCalendarDate(state.preferredDate)) {
      errors.push({
        field: 'preferredDate',
        targetStep: 2,
        message: isTe ? 'చెల్లుబాటు అయ్యే తేదీని ఎంచుకోండి.' : 'Enter a valid calendar date.',
      });
    } else if (state.preferredDate < serverTodayIst) {
      errors.push({
        field: 'preferredDate',
        targetStep: 2,
        message: isTe
          ? 'గత తేదీలను ఎంచుకోవడానికి వీలులేదు (IST).'
          : 'Past consultation dates cannot be requested (Asia/Kolkata).',
      });
    } else if (getHospitalWeekday(state.preferredDate) === 7) {
      errors.push({
        field: 'preferredDate',
        targetStep: 2,
        message: isTe
          ? 'ఆదివారం సాధారణ ఓపీడీ ఉండదు. దయచేసి సోమవారం నుండి శనివారం లోపు తేదీని ఎంచుకోండి.'
          : 'Hospital general OPD operates Monday to Saturday (IST). Please select a weekday or Saturday.',
      });
    } else if (
      config &&
      !isBookingDateWithinHospitalWindow(
        state.preferredDate,
        serverTodayIst,
        config.bookingWindowDays,
      )
    ) {
      errors.push({
        field: 'preferredDate',
        targetStep: 2,
        message: isTe
          ? `రాబోయే ${config.bookingWindowDays} రోజులలోపు తేదీని ఎంచుకోండి.`
          : `Please choose a date within the upcoming ${config.bookingWindowDays}-day booking window.`,
      });
    }
  }

  if (step === 3) {
    const nameCheck = unicodePatientNameSchema.safeParse(state.patientDetails.patientFullName);
    if (!nameCheck.success) {
      errors.push({
        field: 'patientFullName',
        targetStep: 3,
        message: isTe
          ? 'దయచేసి రోగి పూర్తి పేరును నమోదు చేయండి (ఆధార్ లేదా అంకెలు లేకుండా).'
          : nameCheck.error.issues[0]?.message ?? 'Please enter the patient’s full name.',
      });
    }

    if (state.patientDetails.isRepresentedPatient) {
      const repCheck = unicodePatientNameSchema.safeParse(
        state.patientDetails.representativeName,
      );
      if (!repCheck.success) {
        errors.push({
          field: 'representativeName',
          targetStep: 3,
          message: isTe
            ? 'దయచేసి సంప్రదింపు వ్యక్తి / సంరక్షకుల పేరును నమోదు చేయండి.'
            : 'Please enter the contact person or representative’s full name.',
        });
      }
    }

    const phoneCheck = indianPhoneSchema.safeParse(state.patientDetails.patientPhone);
    if (!phoneCheck.success) {
      errors.push({
        field: 'patientPhone',
        targetStep: 3,
        message: isTe
          ? 'చెల్లుబాటు అయ్యే 10 అంకెల భారతీయ ఫోన్ నంబర్‌ను నమోదు చేయండి.'
          : 'Enter a valid 10-digit Indian phone number (e.g. 98480 12345).',
      });
    }

    const emailTrimmed = state.patientDetails.patientEmail.trim();
    if (emailTrimmed.length > 0) {
      const emailCheck = optionalEmailSchema.safeParse(emailTrimmed);
      if (!emailCheck.success) {
        errors.push({
          field: 'patientEmail',
          targetStep: 3,
          message: isTe
            ? 'దయచేసి సరైన ఇమెయిల్ చిరునామాను నమోదు చేయండి లేదా ఖాళీగా వదిలేయండి.'
            : 'Enter a valid email address or leave this field blank.',
        });
      } else if (containsAadhaarNumber(emailTrimmed)) {
        errors.push({
          field: 'patientEmail',
          targetStep: 3,
          message: isTe
            ? 'ఆధార్ సంఖ్యలను నమోదు చేయవద్దు.'
            : 'Do not include Aadhaar or identity document numbers.',
        });
      }
    }
  }

  if (step === 4) {
    if (!state.privacyAcknowledged) {
      errors.push({
        field: 'privacyAcknowledged',
        targetStep: 4,
        message: isTe
          ? 'దయచేసి గోప్యతా విధాన సమాచారాన్ని గమనించినట్లు నిర్ధారించండి.'
          : 'Please acknowledge the privacy notice before submitting your request.',
      });
    }
    if (!config?.requiredPrivacyPolicyVersionTag) {
      errors.push({
        field: 'privacyPolicyVersionTag',
        targetStep: 4,
        message: isTe
          ? 'ఆమోదించబడిన గోప్యతా విధాన వెర్షన్ ఇంకా సిద్ధంగా లేదు. దయచేసి 077998 10077 కు కాల్ చేయండి.'
          : 'Approved hospital privacy policy version is currently unavailable. Please call 077998 10077.',
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Builds the exact validated API body conforming to `createAppointmentApiBodySchema`
 * from transient booking state, keeping optional empty strings omitted safely.
 */
export function buildValidatedAppointmentApiPayload(
  state: AppointmentBookingState,
  config: PublicBookingConfigurationDTO,
): { readonly ok: true; readonly payload: z.infer<typeof createAppointmentApiBodySchema> } | {
  readonly ok: false;
  readonly errors: ReadonlyArray<BookingStepErrorItem>;
} {
  if (!config.requiredPrivacyPolicyVersionTag || !state.specialitySlug) {
    return {
      ok: false,
      errors: [
        {
          field: 'privacyPolicyVersionTag',
          targetStep: 4,
          message: 'Booking configuration or speciality selection is incomplete.',
        },
      ],
    };
  }

  const normalizedPhone =
    normalizeIndianPhone(state.patientDetails.patientPhone) ??
    state.patientDetails.patientPhone.trim();
  const trimmedEmail = state.patientDetails.patientEmail.trim();
  const approvedOpts = new Set(config.approvedCommunicationOptions);

  const candidate = {
    idempotencyKey: state.idempotencyKey,
    patientFullName: state.patientDetails.patientFullName.trim(),
    patientPhone: normalizedPhone,
    ...(trimmedEmail ? { patientEmail: trimmedEmail } : {}),
    isRepresentedPatient: state.patientDetails.isRepresentedPatient,
    ...(state.patientDetails.isRepresentedPatient &&
    state.patientDetails.representativeName.trim()
      ? {
          representativeName: state.patientDetails.representativeName.trim(),
          representativeRelationship: state.patientDetails.representativeRelationship,
        }
      : {}),
    specialitySlug: state.specialitySlug,
    requestedConsultantId: state.requestedConsultantId,
    consultationType: state.consultationType,
    requestSource: 'public_web' as const,
    preferredDate: state.preferredDate,
    preferredSession: state.preferredSession,
    preferredLanguage: state.patientDetails.preferredLanguage,
    privacyAcknowledged: true as const,
    privacyPolicyVersionTag: config.requiredPrivacyPolicyVersionTag,
    communicationPreferences: {
      allowPhoneCalls: state.communicationPreferences.allowPhoneCalls,
      allowSms: approvedOpts.has('sms') && state.communicationPreferences.allowSms,
      allowEmail:
        approvedOpts.has('email') &&
        Boolean(trimmedEmail) &&
        state.communicationPreferences.allowEmail,
      allowWhatsappTransactional:
        approvedOpts.has('whatsapp') &&
        state.communicationPreferences.allowWhatsappTransactional,
      allowMarketingCommunications:
        state.communicationPreferences.allowMarketingCommunications,
    },
    ...(state.honeypot ? { _hp: state.honeypot } : {}),
  };

  const parsed = createAppointmentApiBodySchema.safeParse(candidate);
  if (!parsed.success) {
    const mapped: BookingStepErrorItem[] = parsed.error.issues.map((issue) => {
      const field = String(issue.path[0] ?? 'form');
      return {
        field,
        targetStep: resolveStepForField(field),
        message: issue.message,
      };
    });
    return { ok: false, errors: mapped };
  }

  return { ok: true, payload: parsed.data };
}

export function resolveStepForField(field: string): BookingStep {
  if (
    field === 'specialitySlug' ||
    field === 'requestedConsultantId' ||
    field === 'consultationType'
  ) {
    return 1;
  }
  if (field === 'preferredDate' || field === 'preferredSession') {
    return 2;
  }
  if (
    field === 'patientFullName' ||
    field === 'patientPhone' ||
    field === 'patientEmail' ||
    field === 'representativeName' ||
    field === 'representativeRelationship' ||
    field === 'preferredLanguage' ||
    field === 'communicationPreferences'
  ) {
    return 3;
  }
  return 4;
}
