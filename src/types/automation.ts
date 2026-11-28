/**
 * Typed domain event contracts prepared for Prompts 10–25 automation workflows
 * (n8n, approved email, and Meta WhatsApp notifications).
 * External dispatch remains strictly disabled during Prompt 09.
 */

export type PublicAutomationEventType =
  | 'general_enquiry_received'
  | 'consultation_request_received'
  | 'admission_enquiry_received'
  | 'insurance_enquiry_received'
  | 'health_checkup_enquiry_received'
  | 'online_consultation_enquiry_received';

export interface PublicAutomationEventEnvelope<TMetadata extends Record<string, string | boolean | null>> {
  eventId: string;
  eventType: PublicAutomationEventType;
  occurredAt: string;
  locale: 'en' | 'te';
  sourceRoute: string;
  idempotencyKey: string;
  /** Strictly non-PII routing and category context; sensitive patient fields remain redacted. */
  metadata: TMetadata;
}

export const AUTOMATION_RUNTIME_POLICY = {
  externalDispatchEnabled: false,
  note: 'External webhook and notification dispatch is intentionally disabled until backend workflows open in later prompts.',
} as const;
