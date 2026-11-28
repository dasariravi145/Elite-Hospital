import 'server-only';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import {
  buildClinicalBoundaryReply,
  buildEmergencyEscalationReply,
  classifyAssistantIntent,
  redactSensitivePatientText,
} from '@/features/chatbot/assistant-policy';
import type {
  AssistantCitation,
  AssistantQueryRequest,
  AssistantQueryResponse,
} from '@/types/chatbot';
import type { Locale } from '@/types/i18n';

const ASSISTANT_DISCLAIMER = {
  en: 'Informational guidance only. Not a medical diagnosis or prescription.',
  te: 'కేవలం సమాచార సహాయం మాత్రమే. ఇది వైద్య నిర్ధారణ లేదా మందుల సూచన కాదు.',
} as const;

export interface ApprovedKnowledgeRetriever {
  searchApprovedDocuments(
    query: string,
    locale: Locale,
  ): Promise<ReadonlyArray<AssistantCitation & { excerpt: string }>>;
}

/**
 * Deterministic-first service contract for Elite Care Assistant.
 * Resolves hospital timings, location, specialities, safety boundaries, and
 * emergency escalation deterministically without invoking external AI APIs.
 */
export class EliteCareAssistantService {
  async handleQuery(request: AssistantQueryRequest): Promise<AssistantQueryResponse> {
    const cleanMessage = redactSensitivePatientText(request.message);
    const intent = classifyAssistantIntent(cleanMessage);
    const { locale } = request;

    if (intent === 'emergency_escalation') {
      return {
        reply: buildEmergencyEscalationReply(locale),
        locale,
        intent,
        resolutionMode: 'safety_blocked',
        requiresEmergencyBanner: true,
        suggestReceptionHandover: true,
        citations: [],
        disclaimer: ASSISTANT_DISCLAIMER,
      };
    }

    if (intent === 'out_of_scope_medical_advice') {
      return {
        reply: buildClinicalBoundaryReply(locale),
        locale,
        intent,
        resolutionMode: 'safety_blocked',
        requiresEmergencyBanner: false,
        suggestReceptionHandover: true,
        citations: [],
        disclaimer: ASSISTANT_DISCLAIMER,
      };
    }

    if (intent === 'opd_timings') {
      const reply =
        locale === 'te'
          ? `ఎలైట్ హాస్పిటల్ ఓపీడీ వేళలు (${HOSPITAL_CONFIG.opdSchedule.operatingDays.te}): ఉదయం 9:30 AM – 1:30 PM మరియు సాయంత్రం 4:00 PM – 7:30 PM (IST). దయచేసి సంప్రదింపు కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
          : `Elite Hospital OPD timings (${HOSPITAL_CONFIG.opdSchedule.operatingDays.en}): Morning 9:30 AM – 1:30 PM and Evening 4:00 PM – 7:30 PM (IST). Please call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm specialist availability.`;

      return {
        reply,
        locale,
        intent,
        resolutionMode: 'deterministic',
        requiresEmergencyBanner: false,
        suggestReceptionHandover: false,
        citations: [
          {
            documentId: 'hospital-config-opd',
            title: 'OPD Timings Configuration',
            sourceReference: HOSPITAL_CONFIG.opdSchedule.verification.sourceReference,
          },
        ],
        disclaimer: ASSISTANT_DISCLAIMER,
      };
    }

    if (intent === 'location_directions') {
      const reply =
        locale === 'te'
          ? `ఎలైట్ హాస్పిటల్ చిరునామా: ${HOSPITAL_CONFIG.address.formatted.te} ప్లస్ కోడ్: ${HOSPITAL_CONFIG.address.plusCode}. సహాయం కోసం: ${HOSPITAL_CONFIG.contact.primaryDisplay}.`
          : `Elite Hospital is located at ${HOSPITAL_CONFIG.address.formatted.en} Plus Code: ${HOSPITAL_CONFIG.address.plusCode}. Reception desk: ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;

      return {
        reply,
        locale,
        intent,
        resolutionMode: 'deterministic',
        requiresEmergencyBanner: false,
        suggestReceptionHandover: false,
        citations: [
          {
            documentId: 'hospital-config-address',
            title: 'Hospital Address & Plus Code',
            sourceReference: HOSPITAL_CONFIG.address.verification.sourceReference,
          },
        ],
        disclaimer: ASSISTANT_DISCLAIMER,
      };
    }

    if (intent === 'speciality_info') {
      const names = SPECIALITIES_REGISTRY.map((s) => s.name[locale]).join(', ');
      const reply =
        locale === 'te'
          ? `ఎలైట్ హాస్పిటల్ లోని జాబితా చేయబడిన వైద్య విభాగాలు: ${names}. నిర్దిష్ట వైద్యుల సమయాల కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
          : `Listed medical specialities at Elite Hospital, Tirupati include: ${names}. Pharmacy and X-ray services are also listed on campus. For consultant availability, please call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;

      return {
        reply,
        locale,
        intent,
        resolutionMode: 'deterministic',
        requiresEmergencyBanner: false,
        suggestReceptionHandover: true,
        citations: [
          {
            documentId: 'specialities-registry',
            title: 'Medical Specialities Registry',
            sourceReference: 'Initial hospital intake brief (supplied specialities list)',
          },
        ],
        disclaimer: ASSISTANT_DISCLAIMER,
      };
    }

    const fallbackReply =
      locale === 'te'
        ? `ఎలైట్ హాస్పిటల్ సహాయానికి ధన్యవాదాలు. ప్రస్తుత నిర్మాణ దశలో బాహ్య AI ఇంటిగ్రేషన్ నిలిపివేయబడింది. వైద్య సంప్రదింపు లేదా అపాయింట్‌మెంట్ వివరాల కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించండి.`
        : `Thank you for contacting Elite Hospital, Tirupati. Automated conversational retrieval is scheduled for a later phase; please call our reception desk at ${HOSPITAL_CONFIG.contact.primaryDisplay} for verified OPD and appointment assistance.`;

    return {
      reply: fallbackReply,
      locale,
      intent,
      resolutionMode: 'deterministic',
      requiresEmergencyBanner: false,
      suggestReceptionHandover: true,
      citations: [],
      disclaimer: ASSISTANT_DISCLAIMER,
    };
  }
}
