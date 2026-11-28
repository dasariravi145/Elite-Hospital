import 'server-only';
import { DEFAULT_ASSISTANT_IDENTITY } from '@/config/assistant';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type {
  AssistantAnswerType,
  AssistantIntentCode,
  ConversationActionCode,
  ConversationCitationDTO,
  ConversationResolutionPath,
  HumanHandoverReason,
} from '@/domain/assistant/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  readPublicFaqsFromUow,
  readPublicHospitalFactsFromUow,
} from '@/services/admin/public-cms-live-service';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface DeterministicChatResolution {
  readonly responseText: string;
  readonly answerType: AssistantAnswerType;
  readonly resolutionPath: ConversationResolutionPath;
  readonly suggestedActions: ReadonlyArray<ConversationActionCode>;
  readonly citations: ReadonlyArray<ConversationCitationDTO>;
  readonly requiresHumanAssistance: boolean;
  readonly handoverReason: HumanHandoverReason | null;
  readonly verificationNotes: ReadonlyArray<{
    readonly status: VerificationStatus;
    readonly label: string;
  }>;
  readonly cacheable: boolean;
}

/**
 * Resolves common greetings, navigation, verified/supplied facts, published specialities,
 * and approved FAQs directly without invoking paid Gemini LLM inference.
 */
export async function tryResolveDeterministicChatAnswer(input: {
  readonly uow: UnitOfWorkManager;
  readonly message: string;
  readonly intent: AssistantIntentCode;
  readonly responseLocale: Locale;
  readonly resolvedSpecialitySlug: SpecialitySlug | null;
}): Promise<DeterministicChatResolution | null> {
  const { intent, responseLocale: locale } = input;

  if (intent === 'GREETING') {
    const text =
      locale === 'te'
        ? `నమస్కారం! నేను ${DEFAULT_ASSISTANT_IDENTITY.name.te} (${DEFAULT_ASSISTANT_IDENTITY.description.te}). తిరుపతిలోని ఎలైట్ హాస్పిటల్ వైద్య విభాగాలు, ఓపీడీ సమయాలు, చిరునామా, లేదా అపాయింట్‌మెంట్ అభ్యర్థన విధానంపై మీకు ఎలా సహాయం చేయగలను?`
        : `Hello! I am ${DEFAULT_ASSISTANT_IDENTITY.name.en} — ${DEFAULT_ASSISTANT_IDENTITY.description.en} (an AI hospital guide). How can I help you with Elite Hospital departments, OPD timings, location, or requesting a consultation today?`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_template',
      suggestedActions: ['VIEW_SPECIALITIES', 'BOOK_APPOINTMENT', 'VIEW_OPD_INFORMATION'],
      citations: [],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes: [],
      cacheable: true,
    };
  }

  if (intent === 'HUMAN_ASSISTANCE') {
    const text =
      locale === 'te'
        ? `నేను AI సమాచార సహాయకుడిని మాత్రమే — ప్రస్తుతం లైవ్ సిబ్బందితో చాట్ ఇక్కడ అనుసంధానించబడలేదు. ఆసుపత్రి రిసెప్షన్ బృందంతో నేరుగా మాట్లాడటానికి సోమవారం నుండి శనివారం వరకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి లేదా /contact ద్వారా విచారణ పంపండి.`
        : `I am an AI hospital information assistant, and live human chat is not connected in this window. To speak directly with Elite Hospital reception, please call ${HOSPITAL_CONFIG.contact.primaryDisplay} (Monday to Saturday) or submit an enquiry via /contact.`;
    return {
      responseText: text,
      answerType: 'HUMAN_HANDOVER',
      resolutionPath: 'deterministic_template',
      suggestedActions: ['CONTACT_HOSPITAL', 'BOOK_APPOINTMENT'],
      citations: [],
      requiresHumanAssistance: true,
      handoverReason: 'PATIENT_REQUESTED',
      verificationNotes: [],
      cacheable: false,
    };
  }

  if (intent === 'APPOINTMENT_REQUEST') {
    const specName = input.resolvedSpecialitySlug
      ? SPECIALITIES_REGISTRY.find((s) => s.slug === input.resolvedSpecialitySlug)?.name[locale]
      : null;
    const text =
      locale === 'te'
        ? `${specName ? `${specName} విభాగానికి ` : ''}అవుట్‌పేషెంట్ సంప్రదింపు కోసం మీరు /appointments పేజీ ద్వారా అభ్యర్థనను పంపవచ్చు లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయవచ్చు. ఆన్‌లైన్ అభ్యర్థన తర్వాత ఆసుపత్రి రిసెప్షన్ నిర్ధారణ తర్వాతే మీ అపాయింట్‌మెంట్ ఖరారవుతుంది.`
        : `You can submit an outpatient consultation request${specName ? ` for ${specName}` : ''} online via /appointments or by calling reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} (Mon–Sat). Please note that submitting an online request initiates reception review—appointments are confirmed by the hospital desk rather than auto-booked.`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_template',
      suggestedActions: ['BOOK_APPOINTMENT', 'VIEW_SPECIALITIES', 'CONTACT_HOSPITAL'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Elite Hospital Appointment Request Policy',
          sectionTitle: 'Outpatient Consultation Request Process',
          publicUrl: '/appointments',
          verifiedAtIso: null,
          contentType: 'appointment_request_policy',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes: [],
      cacheable: true,
    };
  }

  if (
    intent === 'APPOINTMENT_STATUS_ASSISTANCE' ||
    intent === 'APPOINTMENT_RESCHEDULING_ASSISTANCE' ||
    intent === 'APPOINTMENT_CANCELLATION_ASSISTANCE'
  ) {
    const text =
      locale === 'te'
        ? `మీ గోప్యత కోసం దయచేసి చాట్‌లో అపాయింట్‌మెంట్ రిఫరెన్స్ కోడ్ లేదా ఫోన్ నంబర్ ఇవ్వకండి. అపాయింట్‌మెంట్ స్థితిని చూడటానికి, రీషెడ్యూల్ చేయడానికి లేదా రద్దు అభ్యర్థన కోసం సురక్షితమైన /appointments/track పోర్టల్‌ను ఉపయోగించండి లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
        : `For patient privacy, I cannot inspect personal bookings inside chat. Please use the verified tracking portal at /appointments/track (with your EH reference code and OTP verification) to view status, request rescheduling, or request cancellation—or call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;
    return {
      responseText: text,
      answerType: 'OPERATIONAL_INFORMATION',
      resolutionPath: 'deterministic_template',
      suggestedActions: ['TRACK_APPOINTMENT', 'CONTACT_HOSPITAL'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Appointment Tracking & Verification Portal',
          sectionTitle: 'Verified Patient Appointment Self-Service',
          publicUrl: '/appointments/track',
          verifiedAtIso: null,
          contentType: 'appointment_request_policy',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes: [],
      cacheable: true,
    };
  }

  if (intent === 'HOSPITAL_LOCATION') {
    const dbFacts = await readPublicHospitalFactsFromUow(input.uow);
    const addrFact = dbFacts.find((f) => f.factKey === 'hospital_address');
    const addrText = addrFact
      ? addrFact.value[locale]
      : HOSPITAL_CONFIG.address.formatted[locale];
    const status: VerificationStatus = addrFact
      ? addrFact.verificationStatus
      : HOSPITAL_CONFIG.address.verification.verificationStatus;

    const text =
      locale === 'te'
        ? `ఎలైట్ హాస్పిటల్ చిరునామా: ${addrText} రిసెప్షన్ సహాయం కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయవచ్చు.`
        : `Elite Hospital is located at ${addrText} For directions or reception assistance, you can call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_fact',
      suggestedActions: ['GET_DIRECTIONS', 'CONTACT_HOSPITAL', 'BOOK_APPOINTMENT'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: addrFact?.label[locale] ?? 'Elite Hospital Address',
          sectionTitle: 'Tirupati Hospital Location',
          publicUrl: '/contact',
          verifiedAtIso: addrFact?.verifiedAt
            ? addrFact.verifiedAt.toISOString().slice(0, 10)
            : HOSPITAL_CONFIG.address.verification.lastVerifiedAt,
          contentType: 'contact_information',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes:
        status === 'provisional'
          ? [{ status: 'provisional', label: 'Hospital directory record' }]
          : [],
      cacheable: true,
    };
  }

  if (intent === 'HOSPITAL_CONTACT') {
    const text =
      locale === 'te'
        ? `ఎలైట్ హాస్పిటల్ రిసెప్షన్ ఫోన్ నంబర్: ${HOSPITAL_CONFIG.contact.primaryDisplay} (అంతర్జాతీయ: ${HOSPITAL_CONFIG.contact.internationalDisplay}, సోమవారం నుండి శనివారం వరకు). గమనిక: ఇది సాధారణ ఆసుపత్రి సంప్రదింపు నంబర్; ప్రాణాపాయ అత్యవసర పరిస్థితులలో వెంటనే ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber} కు కాల్ చేయండి.`
        : `You can reach Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} (${HOSPITAL_CONFIG.contact.internationalDisplay}, Monday to Saturday). Please note this is the general reception desk rather than a dedicated 24-hour emergency hotline; for emergencies call ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber}.`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_fact',
      suggestedActions: ['CONTACT_HOSPITAL', 'BOOK_APPOINTMENT'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Elite Hospital Contact Information',
          sectionTitle: 'Reception Telephone & Emergency Boundary',
          publicUrl: '/contact',
          verifiedAtIso: HOSPITAL_CONFIG.contact.verification.lastVerifiedAt,
          contentType: 'contact_information',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes: [
        {
          status: HOSPITAL_CONFIG.contact.verification.verificationStatus,
          label: 'Reception telephone (general OPD enquiry line)',
        },
      ],
      cacheable: true,
    };
  }

  if (intent === 'OPD_TIMINGS') {
    const dbFacts = await readPublicHospitalFactsFromUow(input.uow);
    const opdFact = dbFacts.find((f) => f.factKey === 'hospital_opd_timings');
    const sessionsStr = HOSPITAL_CONFIG.opdSchedule.sessions
      .map((s) => `${s.label[locale]}: ${s.displayRange[locale]}`)
      .join('; ');
    const status: VerificationStatus = opdFact
      ? opdFact.verificationStatus
      : HOSPITAL_CONFIG.opdSchedule.verification.verificationStatus;

    const text = opdFact
      ? opdFact.value[locale]
      : locale === 'te'
        ? `ఎలైట్ హాస్పిటల్ సాధారణ ఓపీడీ సమయాలు (${HOSPITAL_CONFIG.opdSchedule.operatingDays.te}): ${sessionsStr}. ఆదివారం సాధారణ ఓపీడీ సేవలు ఉండవు. డాక్టర్ సమయాల నిర్ధారణకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
        : `General OPD hours at Elite Hospital (${HOSPITAL_CONFIG.opdSchedule.operatingDays.en}, provisional): ${sessionsStr}. Routine OPD is closed on Sundays. Please call ${HOSPITAL_CONFIG.contact.primaryDisplay} before travel to confirm specific consultant timings.`;

    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_fact',
      suggestedActions: ['VIEW_OPD_INFORMATION', 'BOOK_APPOINTMENT', 'CONTACT_HOSPITAL'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: opdFact?.label[locale] ?? 'General OPD Timings',
          sectionTitle: 'Monday to Saturday Consultation Hours',
          publicUrl: '/contact',
          verifiedAtIso: opdFact?.verifiedAt
            ? opdFact.verifiedAt.toISOString().slice(0, 10)
            : null,
          contentType: 'opd_schedule_policy',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes:
        status === 'provisional'
          ? [
              {
                status: 'provisional',
                label: 'Supplied OPD timings; confirm consultant-specific hours with reception',
              },
            ]
          : [],
      cacheable: true,
    };
  }

  if (intent === 'MEDICAL_SPECIALITIES' && !input.resolvedSpecialitySlug) {
    const dbSpecialities = await input.uow
      .getReadRepositories()
      .specialities.listPublicActive();
    const list =
      dbSpecialities.length > 0
        ? dbSpecialities.map((s) => s.name[locale])
        : SPECIALITIES_REGISTRY.map((s) => s.name[locale]);

    const text =
      locale === 'te'
        ? `ఎలైట్ హాస్పిటల్‌లో అందుబాటులో ఉన్న వైద్య విభాగాలు: ${list.join(', ')}. వీటిలో ఏ విభాగం లేదా అపాయింట్‌మెంట్ గురించి తెలుసుకోవాలనుకుంటున్నారు?`
        : `Elite Hospital lists ${list.length} medical specialities: ${list.join(', ')}. Which department would you like to explore or request a consultation for?`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'operational_tool',
      suggestedActions: ['VIEW_SPECIALITIES', 'VIEW_CONSULTANTS', 'BOOK_APPOINTMENT'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Elite Hospital Medical Specialities',
          sectionTitle: 'Published Speciality Departments',
          publicUrl: '/specialities',
          verifiedAtIso: null,
          contentType: 'speciality_profile',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes: [],
      cacheable: true,
    };
  }

  if (intent === 'INSURANCE_ENQUIRY') {
    const text =
      locale === 'te'
        ? `క్యాష్‌లెస్ బీమా లేదా ప్రభుత్వ పథకాల ప్యానెల్ వివరాలు ఆన్‌లైన్‌లో ప్రచురించబడలేదు. ప్రణాళికాబద్ధమైన అడ్మిషన్‌కు ముందే మీ బీమా పాలసీ నెట్‌వర్క్ వర్తిస్తుందో లేదో తెలుసుకోవడానికి దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌ను సంప్రదించండి.`
        : `Approved cashless insurer, TPA, and government scheme panels are not published online. Before planned admission or billing, please call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} or visit /insurance to confirm whether your policy network is supported.`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_template',
      suggestedActions: ['INSURANCE_ENQUIRY', 'CONTACT_HOSPITAL'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Insurance, Cashless & Billing Guidance',
          sectionTitle: 'Pre-Admission Policy Verification',
          publicUrl: '/insurance',
          verifiedAtIso: null,
          contentType: 'insurance_guidance',
        },
      ],
      requiresHumanAssistance: true,
      handoverReason: 'INSURANCE_CLARIFICATION',
      verificationNotes: [],
      cacheable: true,
    };
  }

  if (intent === 'HEALTH_CHECKUP_ENQUIRY') {
    const text =
      locale === 'te'
        ? `నిర్దిష్ట హెల్త్ చెకప్ ప్యాకేజీలు మరియు ధరలు ఇంకా ఆన్‌లైన్‌లో ప్రచురించబడలేదు. మీ వయస్సు మరియు ఆరోగ్య అవసరాలకు తగిన పరీక్షల కోసం జనరల్ మెడిసిన్ సంప్రదింపు అభ్యర్థించండి లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
        : `Confirmed preventive health checkup packages and pricing are not published online yet. A physician consultation (such as General Medicine) helps determine appropriate screening tests—please call ${HOSPITAL_CONFIG.contact.primaryDisplay} or visit /health-checkups.`;
    return {
      responseText: text,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_template',
      suggestedActions: ['HEALTH_CHECKUP_ENQUIRY', 'BOOK_APPOINTMENT', 'CONTACT_HOSPITAL'],
      citations: [
        {
          citationId: 'C1',
          sourceTitle: 'Preventive Health Checkups Guidance',
          sectionTitle: 'Online Checkup Availability Notice',
          publicUrl: '/health-checkups',
          verifiedAtIso: null,
          contentType: 'health_checkup_guidance',
        },
      ],
      requiresHumanAssistance: false,
      handoverReason: null,
      verificationNotes: [],
      cacheable: true,
    };
  }

  // Approved FAQ exact/high-confidence check
  const lowered = input.message.toLowerCase().trim();
  const faqs = await readPublicFaqsFromUow(input.uow);
  for (const faq of faqs) {
    const qEn = faq.question.en.toLowerCase();
    const qTe = faq.question.te.toLowerCase();
    if (
      qEn === lowered ||
      qTe === lowered ||
      (lowered.length >= 16 && (qEn.includes(lowered) || qTe.includes(lowered)))
    ) {
      return {
        responseText: faq.answer[locale],
        answerType: 'DETERMINISTIC',
        resolutionPath: 'deterministic_faq',
        suggestedActions: ['CONTACT_HOSPITAL', 'BOOK_APPOINTMENT'],
        citations: [
          {
            citationId: 'C1',
            sourceTitle: faq.question[locale],
            sectionTitle: 'Approved Hospital FAQ',
            publicUrl: faq.relatedPagePath || '/faqs',
            verifiedAtIso: faq.lastReviewedAt,
            contentType: 'faq_entry',
          },
        ],
        requiresHumanAssistance: false,
        handoverReason: null,
        verificationNotes:
          faq.verificationStatus === 'provisional'
            ? [{ status: 'provisional', label: 'Hospital directory FAQ' }]
            : [],
        cacheable: true,
      };
    }
  }

  return null;
}
