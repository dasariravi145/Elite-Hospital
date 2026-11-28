import type { Locale, LocalizedText } from '@/types/i18n';

export type AssistantIntent =
  | 'hospital_info'
  | 'speciality_info'
  | 'consultant_info'
  | 'opd_timings'
  | 'appointment_assistance'
  | 'appointment_status'
  | 'location_directions'
  | 'reception_handover'
  | 'emergency_escalation'
  | 'out_of_scope_medical_advice'
  | 'general_approved_rag';

export type AssistantResolutionMode = 'deterministic' | 'rag_llm' | 'safety_blocked';

export interface AssistantCitation {
  documentId: string;
  title: string;
  sourceReference: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  locale: Locale;
  content: string;
  intent?: AssistantIntent;
  resolutionMode?: AssistantResolutionMode;
  citations?: ReadonlyArray<AssistantCitation>;
  requiresEmergencyBanner?: boolean;
  suggestReceptionHandover?: boolean;
  createdAt: string;
}

export interface AssistantQueryRequest {
  sessionId: string;
  locale: Locale;
  message: string;
}

export interface AssistantQueryResponse {
  reply: string;
  locale: Locale;
  intent: AssistantIntent;
  resolutionMode: AssistantResolutionMode;
  requiresEmergencyBanner: boolean;
  suggestReceptionHandover: boolean;
  citations: ReadonlyArray<AssistantCitation>;
  disclaimer: LocalizedText;
}

export interface AssistantUsageRecord {
  sessionIdHash: string;
  locale: Locale;
  intent: AssistantIntent;
  resolutionMode: AssistantResolutionMode;
  tokenCountEstimate: number;
  latencyMs: number;
  createdAt: string;
}
