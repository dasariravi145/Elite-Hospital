import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  HOSPITAL_TIMEZONE,
  getTodayIstIsoDate,
  isOpdOperatingDay,
} from '@/lib/formatting';
import type {
  ConsultantPublicDTO,
  ConsultantScheduleException,
  ConsultantScheduleRule,
  ConsultationType,
  IsoWeekdayMonToSun,
  ResolvedConsultantAvailability,
} from '@/types/consultants';

const SHORT_WEEKDAY_TO_ISO: Record<string, IsoWeekdayMonToSun> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

/**
 * Resolves ISO weekday (1 = Mon .. 7 = Sun) strictly in Asia/Kolkata for a YYYY-MM-DD date.
 */
export function getIstDayOfWeek(isoDate: string): IsoWeekdayMonToSun | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return null;
  }

  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
  if (Number.isNaN(probe.getTime())) {
    return null;
  }

  const shortDay = new Intl.DateTimeFormat('en-US', {
    timeZone: HOSPITAL_TIMEZONE,
    weekday: 'short',
  }).format(probe);

  return SHORT_WEEKDAY_TO_ISO[shortDay] ?? null;
}

export interface AvailabilityResolutionInput {
  consultant: ConsultantPublicDTO;
  preferredDate?: string;
  preferredSession?: 'morning' | 'evening';
  consultationType?: ConsultationType;
  scheduleRules?: ReadonlyArray<ConsultantScheduleRule>;
  scheduleExceptions?: ReadonlyArray<ConsultantScheduleException>;
  /** Must stay false until Prompts 10–13 verified slot backend is active. */
  hasVerifiedSlotBackend?: boolean;
}

function isRuleEffectiveOnDate(rule: ConsultantScheduleRule, isoDate: string): boolean {
  if (!rule.isActive || rule.approvalStatus !== 'approved') {
    return false;
  }
  if (isoDate < rule.effectiveStartDate) {
    return false;
  }
  if (rule.effectiveEndDate && isoDate > rule.effectiveEndDate) {
    return false;
  }
  return true;
}

/**
 * Deterministic consultant availability resolution enforcing exception precedence,
 * Asia/Kolkata weekday validation, non-fabricated availability states, and appointment eligibility.
 */
export function resolveConsultantAvailability({
  consultant,
  preferredDate,
  preferredSession = 'morning',
  consultationType = 'in_person',
  scheduleRules = [],
  scheduleExceptions = [],
  hasVerifiedSlotBackend = false,
}: AvailabilityResolutionInput): ResolvedConsultantAvailability {
  if (!consultant.isVerified || consultant.isTestFixture) {
    return {
      state: 'schedule_unavailable',
      canRequestAppointment: false,
      message: {
        en: 'Consultant profile is not open for public scheduling.',
        te: 'ఈ వైద్యుల ప్రొఫైల్ పబ్లిక్ షెడ్యూలింగ్‌కు అందుబాటులో లేదు.',
      },
    };
  }

  if (!consultant.appointmentRequestEligible) {
    return {
      state: 'schedule_unavailable',
      canRequestAppointment: false,
      message: {
        en: `Online appointment requests are not open for this consultant. Please call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
        te: `ఈ వైద్యుల కోసం ఆన్‌లైన్ అపాయింట్‌మెంట్ అభ్యర్థనలు అందుబాటులో లేవు. దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
      },
    };
  }

  if (consultationType === 'online' && !consultant.onlineConsultationEligible) {
    return {
      state: 'temporarily_unavailable',
      canRequestAppointment: false,
      message: {
        en: 'Online consultation is not enabled for this consultant. Please choose In-person Consultation or contact reception.',
        te: 'ఈ వైద్యుల కోసం ఆన్‌లైన్ సంప్రదింపు అందుబాటులో లేదు. దయచేసి ఆసుపత్రి ప్రత్యక్ష సంప్రదింపును ఎంచుకోండి.',
      },
    };
  }

  if (!consultant.consultationTypes.includes(consultationType)) {
    return {
      state: 'temporarily_unavailable',
      canRequestAppointment: false,
      message: {
        en: 'Selected consultation type is not offered for this profile.',
        te: 'ఎంచుకున్న సంప్రదింపు విధానం ఈ ప్రొఫైల్‌లో అందుబాటులో లేదు.',
      },
    };
  }

  const targetDate = preferredDate && preferredDate.length === 10
    ? preferredDate
    : getTodayIstIsoDate();

  const istWeekday = getIstDayOfWeek(targetDate);
  if (!istWeekday || !isOpdOperatingDay(targetDate)) {
    return {
      state: 'temporarily_unavailable',
      canRequestAppointment: false,
      displayDate: targetDate,
      message: {
        en: `Regular hospital OPD consultations operate Monday to Saturday (IST). For Sunday urgent support, call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
        te: `సాధారణ ఓపీడీ సంప్రదింపులు సోమవారం నుండి శనివారం వరకు (IST) ఉంటాయి. ఆదివారం అత్యవసర సహాయానికి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
      },
    };
  }

  // 1. Hospital-wide holiday override takes immediate precedence over consultant schedules.
  const hospitalHoliday = scheduleExceptions.find(
    (exc) =>
      exc.isActive &&
      exc.approvalStatus === 'approved' &&
      exc.consultantId === null &&
      exc.kind === 'hospital_holiday' &&
      exc.exceptionDate === targetDate &&
      (exc.sessionType === 'all' || exc.sessionType === preferredSession),
  );

  if (hospitalHoliday) {
    return {
      state: 'temporarily_unavailable',
      canRequestAppointment: false,
      displayDate: targetDate,
      appliedExceptionKind: hospitalHoliday.kind,
      message: hospitalHoliday.reasonSummary ?? {
        en: `Hospital holiday schedule applies on ${targetDate}. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} for emergency assistance.`,
        te: `${targetDate} తేదీన ఆసుపత్రి సెలవు షెడ్యూల్ వర్తిస్తుంది. అత్యవసర సహాయానికి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
      },
    };
  }

  // 2. Date-specific consultant exception overrides recurring schedules.
  const consultantException = scheduleExceptions.find(
    (exc) =>
      exc.isActive &&
      exc.approvalStatus === 'approved' &&
      exc.consultantId === consultant.id &&
      exc.exceptionDate === targetDate &&
      (exc.sessionType === 'all' || exc.sessionType === preferredSession),
  );

  if (consultantException) {
    if (
      consultantException.kind === 'consultant_leave' ||
      consultantException.kind === 'temporarily_unavailable'
    ) {
      return {
        state: 'temporarily_unavailable',
        canRequestAppointment: false,
        displayDate: targetDate,
        appliedExceptionKind: consultantException.kind,
        message: consultantException.reasonSummary ?? {
          en: `Consultant is unavailable on ${targetDate} for the selected session. Call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} for alternative timings.`,
          te: `${targetDate} తేదీన ఎంచుకున్న సెషన్‌లో వైద్యులు అందుబాటులో లేరు. ఇతర సమయాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
        },
      };
    }

    if (
      consultantException.consultationTypeRestriction &&
      consultantException.consultationTypeRestriction !== consultationType
    ) {
      return {
        state: 'temporarily_unavailable',
        canRequestAppointment: false,
        displayDate: targetDate,
        appliedExceptionKind: consultantException.kind,
        message: {
          en: `Selected consultation type is restricted on ${targetDate}. Please contact reception for guidance.`,
          te: `${targetDate} తేదీన ఎంచుకున్న సంప్రదింపు విధానానికి అనుమతి లేదు.`,
        },
      };
    }

    const overrideWindow =
      consultantException.overrideStartTime24 && consultantException.overrideEndTime24
        ? `${consultantException.overrideStartTime24} – ${consultantException.overrideEndTime24} IST`
        : undefined;

    return {
      state: 'requires_confirmation',
      canRequestAppointment: true,
      displayDate: targetDate,
      effectiveWindowLabel: overrideWindow,
      appliedExceptionKind: consultantException.kind,
      message: consultantException.reasonSummary ?? {
        en: `Temporary schedule modification noted for ${targetDate}. Reception confirmation is required before attending.`,
        te: `${targetDate} తేదీకి తాత్కాలిక సమయ మార్పు ఉంది. హాజరయ్యే ముందు రిసెప్షన్ నిర్ధారణ అవసరం.`,
      },
    };
  }

  // 3. Evaluate approved recurring schedules for this consultant on the requested IST weekday.
  const consultantApprovedRules = scheduleRules.filter(
    (rule) =>
      rule.consultantId === consultant.id && isRuleEffectiveOnDate(rule, targetDate),
  );

  if (consultantApprovedRules.length === 0) {
    if (consultant.availabilityStatus === 'schedule_unavailable') {
      return {
        state: 'schedule_unavailable',
        canRequestAppointment: false,
        displayDate: targetDate,
        message: {
          en: `Individual schedule details are currently unavailable. Call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
          te: `వ్యక్తిగత సంప్రదింపు సమయ వివరాలు ప్రస్తుతం అందుబాటులో లేవు. ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
        },
      };
    }

    return {
      state: 'schedule_pending_confirmation',
      canRequestAppointment: true,
      displayDate: targetDate,
      message: {
        en: `Individual consultant schedule is pending confirmation. Selecting a preferred date here does not reserve a slot; call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm.`,
        te: `వైద్యుల వ్యక్తిగత సమయాలు నిర్ధారణ దశలో ఉన్నాయి. ఇది స్లాట్ రిజర్వ్ చేయదు; నిర్ధారణ కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
      },
    };
  }

  const matchingSessionRule = consultantApprovedRules.find(
    (rule) =>
      rule.dayOfWeek === istWeekday &&
      rule.sessionType === preferredSession &&
      rule.consultationType === consultationType,
  );

  if (!matchingSessionRule) {
    return {
      state: 'temporarily_unavailable',
      canRequestAppointment: false,
      displayDate: targetDate,
      message: {
        en: `No approved recurring ${preferredSession} OPD session is listed on ${targetDate}. Please select another day/session or call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
        te: `${targetDate} తేదీన ఎంచుకున్న ఓపీడీ సెషన్ జాబితాలో లేదు. మరొక తేదీని ఎంచుకోండి లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
      },
    };
  }

  const windowLabel = `${matchingSessionRule.startTime24} – ${matchingSessionRule.endTime24} IST`;

  if (hasVerifiedSlotBackend) {
    return {
      state: 'verified_slot_available',
      canRequestAppointment: true,
      displayDate: targetDate,
      effectiveWindowLabel: windowLabel,
      message: {
        en: `Approved schedule window on ${targetDate}: ${windowLabel}.`,
        te: `${targetDate} తేదీన ఆమోదించబడిన సమయం: ${windowLabel}.`,
      },
    };
  }

  return {
    state: 'general_schedule_available',
    canRequestAppointment: true,
    displayDate: targetDate,
    effectiveWindowLabel: windowLabel,
    message: {
      en: `Approved general schedule applies (${windowLabel}), subject to reception confirmation. Selecting preferences does not confirm an appointment.`,
      te: `ఆమోదించబడిన సాధారణ సమయం (${windowLabel}) వర్తిస్తుంది; రిసెప్షన్ నిర్ధారణ అవసరం.`,
    },
  };
}
