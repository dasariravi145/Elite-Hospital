import type {
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationTemplateEntity,
} from '@/domain/communications/types';
import type { Locale } from '@/types/i18n';

export interface ApprovedTemplateSeed {
  readonly id: string;
  readonly templateKey: string;
  readonly purpose: CommunicationPurpose;
  readonly channel: CommunicationChannelType;
  readonly locale: Locale;
  readonly version: number;
  readonly externalTemplateName: string | null;
  readonly dltTemplateId: string | null;
  readonly subjectTemplate: string | null;
  readonly bodyTemplate: string;
  readonly allowedVariables: ReadonlyArray<string>;
}

const BASE_TIMESTAMP = new Date('2026-11-26T00:00:00.000Z');

/**
 * Hospital-approved EN and TE transactional templates for Elite Hospital, Tirupati.
 * Strictly separates Appointment Requests from Confirmed Appointments, Reschedule Proposals
 * from Confirmed Reschedules, and omits any unverified clinical claims or medical advice.
 */
export const APPROVED_BASELINE_TEMPLATE_SEEDS: ReadonlyArray<ApprovedTemplateSeed> = [
  // 1. Appointment Request Received (Request != Confirmed!)
  {
    id: '91000000-0000-4000-8000-000000000001',
    templateKey: 'appt_request_received',
    purpose: 'appointment_request_received',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_appt_request_received_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital, Tirupati: We received your appointment request (Ref: {{referenceCode}}) for {{specialityName}} on {{requestedDate}} ({{sessionLabel}}). This is a request awaiting reception confirmation, not a confirmed booking. Track status: {{trackingUrl}} | Reception: 077998 10077. Reply STOP to opt out.',
    allowedVariables: ['referenceCode', 'specialityName', 'requestedDate', 'sessionLabel', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000002',
    templateKey: 'appt_request_received',
    purpose: 'appointment_request_received',
    channel: 'whatsapp',
    locale: 'te',
    version: 1,
    externalTemplateName: 'eh_appt_request_received_te_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'ఎలైట్ హాస్పిటల్, తిరుపతి: {{requestedDate}} ({{sessionLabel}}) కోసం {{specialityName}} అపాయింట్‌మెంట్ అభ్యర్థన (Ref: {{referenceCode}}) అందింది. ఇది ఇంకా నిర్ధారించబడిన బుకింగ్ కాదు; రిసెప్షన్ నిర్ధారణ అవసరం. స్థితి: {{trackingUrl}} | ఫోన్: 077998 10077.',
    allowedVariables: ['referenceCode', 'specialityName', 'requestedDate', 'sessionLabel', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000003',
    templateKey: 'appt_request_received',
    purpose: 'appointment_request_received',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Appointment Request Received (Ref: {{referenceCode}}) — Elite Hospital, Tirupati',
    bodyTemplate:
      'Dear {{patientName}},\n\nThank you for contacting Elite Hospital, Tirupati. Your appointment request (Reference: {{referenceCode}}) for {{specialityName}} on {{requestedDate}} ({{sessionLabel}}) has been received and is awaiting reception review.\n\nPlease note: this request is NOT yet a confirmed consultation slot.\n\nTrack your request securely: {{trackingUrl}}\nReception desk: 077998 10077',
    allowedVariables: ['patientName', 'referenceCode', 'specialityName', 'requestedDate', 'sessionLabel', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000004',
    templateKey: 'appt_request_received',
    purpose: 'appointment_request_received',
    channel: 'email',
    locale: 'te',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'అపాయింట్‌మెంట్ అభ్యర్థన అందింది (Ref: {{referenceCode}}) — ఎలైట్ హాస్పిటల్',
    bodyTemplate:
      'ప్రియమైన {{patientName}},\n\nఎలైట్ హాస్పిటల్, తిరుపతికి ధన్యవాదాలు. {{requestedDate}} ({{sessionLabel}}) కోసం {{specialityName}} అపాయింట్‌మెంట్ అభ్యర్థన (Ref: {{referenceCode}}) అందింది. ఇది రిసెప్షన్ నిర్ధారణ కోసం వేచి ఉంది (ఇంకా నిర్ధారించబడిన స్లాట్ కాదు).\n\nస్థితిని చూడండి: {{trackingUrl}}\nరిసెప్షన్: 077998 10077',
    allowedVariables: ['patientName', 'referenceCode', 'specialityName', 'requestedDate', 'sessionLabel', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000005',
    templateKey: 'appt_request_received',
    purpose: 'appointment_request_received',
    channel: 'sms',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: 'DLT_PENDING_APPT_REQ_EN',
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital Tirupati: Appointment request {{referenceCode}} ({{requestedDate}} {{sessionLabel}}) received & awaiting confirmation. Info: 077998 10077',
    allowedVariables: ['referenceCode', 'requestedDate', 'sessionLabel'],
  },

  // 2. Appointment Confirmed
  {
    id: '91000000-0000-4000-8000-000000000006',
    templateKey: 'appt_confirmed',
    purpose: 'appointment_confirmed',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_appt_confirmed_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital, Tirupati: Your appointment (Ref: {{referenceCode}}) is CONFIRMED with {{consultantName}} ({{specialityName}}) on {{confirmedDate}} ({{sessionLabel}}, {{timeWindowIst}}). Address: {{hospitalAddress}} | Manage: {{trackingUrl}} | Helpline: 077998 10077.',
    allowedVariables: ['referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'sessionLabel', 'timeWindowIst', 'hospitalAddress', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000007',
    templateKey: 'appt_confirmed',
    purpose: 'appointment_confirmed',
    channel: 'whatsapp',
    locale: 'te',
    version: 1,
    externalTemplateName: 'eh_appt_confirmed_te_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'ఎలైట్ హాస్పిటల్, తిరుపతి: మీ అపాయింట్‌మెంట్ (Ref: {{referenceCode}}) {{confirmedDate}} ({{sessionLabel}}, {{timeWindowIst}}) నాడు {{consultantName}} ({{specialityName}}) గారితో నిర్ధారించబడింది. చిరునామా: {{hospitalAddress}} | నిర్వహణ: {{trackingUrl}} | ఫోన్: 077998 10077.',
    allowedVariables: ['referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'sessionLabel', 'timeWindowIst', 'hospitalAddress', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000008',
    templateKey: 'appt_confirmed',
    purpose: 'appointment_confirmed',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Confirmed Appointment (Ref: {{referenceCode}}) — Elite Hospital, Tirupati',
    bodyTemplate:
      'Dear {{patientName}},\n\nYour appointment at Elite Hospital, Tirupati is CONFIRMED.\n\nReference: {{referenceCode}}\nConsultant: {{consultantName}}\nSpeciality: {{specialityName}}\nDate & Session: {{confirmedDate}} ({{sessionLabel}}, {{timeWindowIst}})\nLocation: {{hospitalAddress}}\n\nTo view status or request changes: {{trackingUrl}}\nReception desk: 077998 10077',
    allowedVariables: ['patientName', 'referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'sessionLabel', 'timeWindowIst', 'hospitalAddress', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000009',
    templateKey: 'appt_confirmed',
    purpose: 'appointment_confirmed',
    channel: 'sms',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: 'DLT_PENDING_APPT_CONF_EN',
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital Tirupati: Appt {{referenceCode}} CONFIRMED with {{consultantName}} on {{confirmedDate}} ({{timeWindowIst}}). Help: 077998 10077',
    allowedVariables: ['referenceCode', 'consultantName', 'confirmedDate', 'timeWindowIst'],
  },

  // 3. Appointment Reminder
  {
    id: '91000000-0000-4000-8000-000000000010',
    templateKey: 'appt_reminder',
    purpose: 'appointment_reminder',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_appt_reminder_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Reminder — Elite Hospital, Tirupati: Your confirmed appointment (Ref: {{referenceCode}}) with {{consultantName}} ({{specialityName}}) is scheduled for {{confirmedDate}} ({{timeWindowIst}}). Need changes? Visit {{trackingUrl}} or call 077998 10077.',
    allowedVariables: ['referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'timeWindowIst', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000011',
    templateKey: 'appt_reminder',
    purpose: 'appointment_reminder',
    channel: 'whatsapp',
    locale: 'te',
    version: 1,
    externalTemplateName: 'eh_appt_reminder_te_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'జ్ఞాపిక — ఎలైట్ హాస్పిటల్, తిరుపతి: {{confirmedDate}} ({{timeWindowIst}}) నాడు {{consultantName}} ({{specialityName}}) గారితో మీ అపాయింట్‌మెంట్ (Ref: {{referenceCode}}) ఉంది. మార్పుల కోసం {{trackingUrl}} లేదా 077998 10077 ను సంప్రదించండి.',
    allowedVariables: ['referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'timeWindowIst', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000012',
    templateKey: 'appt_reminder',
    purpose: 'appointment_reminder',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Appointment Reminder for {{confirmedDate}} (Ref: {{referenceCode}}) — Elite Hospital',
    bodyTemplate:
      'Dear {{patientName}},\n\nThis is a reminder of your upcoming confirmed consultation at Elite Hospital, Tirupati.\n\nReference: {{referenceCode}}\nConsultant: {{consultantName}} ({{specialityName}})\nDate & Window: {{confirmedDate}} ({{timeWindowIst}})\nAddress: {{hospitalAddress}}\n\nManage your appointment: {{trackingUrl}}\nReception: 077998 10077',
    allowedVariables: ['patientName', 'referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'timeWindowIst', 'hospitalAddress', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000013',
    templateKey: 'appt_reminder',
    purpose: 'appointment_reminder',
    channel: 'sms',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: 'DLT_PENDING_APPT_REMIND_EN',
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital Tirupati Reminder: Appt {{referenceCode}} with {{consultantName}} on {{confirmedDate}} ({{timeWindowIst}}). Help: 077998 10077',
    allowedVariables: ['referenceCode', 'consultantName', 'confirmedDate', 'timeWindowIst'],
  },

  // 4. Reschedule Proposal (Proposal != Confirmed Reschedule!)
  {
    id: '91000000-0000-4000-8000-000000000014',
    templateKey: 'appt_reschedule_proposal',
    purpose: 'appointment_reschedule_proposal',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_appt_reschedule_proposal_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital, Tirupati: Our reception team has PROPOSED an updated slot for appointment {{referenceCode}}: {{proposedDate}} ({{timeWindowIst}}) with {{consultantName}}. Please accept or decline securely at {{trackingUrl}} or call 077998 10077.',
    allowedVariables: ['referenceCode', 'proposedDate', 'timeWindowIst', 'consultantName', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000015',
    templateKey: 'appt_reschedule_proposal',
    purpose: 'appointment_reschedule_proposal',
    channel: 'whatsapp',
    locale: 'te',
    version: 1,
    externalTemplateName: 'eh_appt_reschedule_proposal_te_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'ఎలైట్ హాస్పిటల్, తిరుపతి: మీ అపాయింట్‌మెంట్ ({{referenceCode}}) కోసం {{proposedDate}} ({{timeWindowIst}}) నాడు {{consultantName}} గారితో కొత్త సమయం ప్రతిపాదించబడింది. దయచేసి {{trackingUrl}} ద్వారా అంగీకరించండి లేదా 077998 10077 కు కాల్ చేయండి.',
    allowedVariables: ['referenceCode', 'proposedDate', 'timeWindowIst', 'consultantName', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000016',
    templateKey: 'appt_reschedule_proposal',
    purpose: 'appointment_reschedule_proposal',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Action Required: Proposed Appointment Time (Ref: {{referenceCode}}) — Elite Hospital',
    bodyTemplate:
      'Dear {{patientName}},\n\nReception has proposed an updated consultation time for your appointment ({{referenceCode}}):\nProposed Date & Window: {{proposedDate}} ({{timeWindowIst}})\nConsultant: {{consultantName}}\n\nThis time is NOT confirmed until you respond. Please review and respond at {{trackingUrl}} or call 077998 10077.',
    allowedVariables: ['patientName', 'referenceCode', 'proposedDate', 'timeWindowIst', 'consultantName', 'trackingUrl'],
  },

  // 5. Rescheduled Confirmation
  {
    id: '91000000-0000-4000-8000-000000000017',
    templateKey: 'appt_rescheduled',
    purpose: 'appointment_rescheduled',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_appt_rescheduled_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital, Tirupati: Your appointment (Ref: {{referenceCode}}) is now RESCHEDULED and CONFIRMED with {{consultantName}} ({{specialityName}}) on {{confirmedDate}} ({{timeWindowIst}}). Manage: {{trackingUrl}} | Helpline: 077998 10077.',
    allowedVariables: ['referenceCode', 'consultantName', 'specialityName', 'confirmedDate', 'timeWindowIst', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000018',
    templateKey: 'appt_rescheduled',
    purpose: 'appointment_rescheduled',
    channel: 'whatsapp',
    locale: 'te',
    version: 1,
    externalTemplateName: 'eh_appt_rescheduled_te_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'ఎలైట్ హాస్పిటల్, తిరుపతి: మీ అపాయింట్‌మెంట్ (Ref: {{referenceCode}}) {{confirmedDate}} ({{timeWindowIst}}) నాడు {{consultantName}} గారితో కొత్త సమయానికి నిర్ధారించబడింది. వివరాలు: {{trackingUrl}} | ఫోన్: 077998 10077.',
    allowedVariables: ['referenceCode', 'consultantName', 'confirmedDate', 'timeWindowIst', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000019',
    templateKey: 'appt_rescheduled',
    purpose: 'appointment_rescheduled',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Appointment Rescheduled & Confirmed (Ref: {{referenceCode}}) — Elite Hospital',
    bodyTemplate:
      'Dear {{patientName}},\n\nYour appointment (Reference: {{referenceCode}}) has been rescheduled and confirmed.\nNew Date & Window: {{confirmedDate}} ({{timeWindowIst}})\nConsultant: {{consultantName}} ({{specialityName}})\n\nTrack details: {{trackingUrl}}\nReception: 077998 10077',
    allowedVariables: ['patientName', 'referenceCode', 'confirmedDate', 'timeWindowIst', 'consultantName', 'specialityName', 'trackingUrl'],
  },

  // 6. Appointment Cancelled / Declined
  {
    id: '91000000-0000-4000-8000-000000000020',
    templateKey: 'appt_cancelled_or_declined',
    purpose: 'appointment_cancelled_or_declined',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_appt_cancelled_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital, Tirupati: Update regarding appointment Ref {{referenceCode}} — {{outcomeSummary}}. For rebooking or assistance, visit {{trackingUrl}} or call reception at 077998 10077.',
    allowedVariables: ['referenceCode', 'outcomeSummary', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000021',
    templateKey: 'appt_cancelled_or_declined',
    purpose: 'appointment_cancelled_or_declined',
    channel: 'whatsapp',
    locale: 'te',
    version: 1,
    externalTemplateName: 'eh_appt_cancelled_te_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'ఎలైట్ హాస్పిటల్, తిరుపతి: అపాయింట్‌మెంట్ Ref {{referenceCode}} సమాచారం — {{outcomeSummary}}. సహాయం కోసం {{trackingUrl}} లేదా 077998 10077 ను సంప్రదించండి.',
    allowedVariables: ['referenceCode', 'outcomeSummary', 'trackingUrl'],
  },
  {
    id: '91000000-0000-4000-8000-000000000022',
    templateKey: 'appt_cancelled_or_declined',
    purpose: 'appointment_cancelled_or_declined',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Appointment Status Update (Ref: {{referenceCode}}) — Elite Hospital, Tirupati',
    bodyTemplate:
      'Dear {{patientName}},\n\nYour appointment (Reference: {{referenceCode}}) status has been updated: {{outcomeSummary}}.\n\nTo request another appointment or speak with reception, visit {{trackingUrl}} or call 077998 10077.',
    allowedVariables: ['patientName', 'referenceCode', 'outcomeSummary', 'trackingUrl'],
  },

  // 7. Verification OTP (rendered exclusively in-memory via direct provider adapter; NEVER stored in outbox/n8n)
  {
    id: '91000000-0000-4000-8000-000000000023',
    templateKey: 'appt_verification_otp',
    purpose: 'appointment_verification_otp',
    channel: 'sms',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: 'DLT_PENDING_OTP_EN',
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital Tirupati: Your one-time verification code for {{referenceCode}} is {{otpCode}}. Valid for {{expiresMinutes}} min. Do not share with anyone.',
    allowedVariables: ['referenceCode', 'otpCode', 'expiresMinutes'],
  },
  {
    id: '91000000-0000-4000-8000-000000000024',
    templateKey: 'appt_verification_otp',
    purpose: 'appointment_verification_otp',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Verification Code for Appointment {{referenceCode}} — Elite Hospital',
    bodyTemplate:
      'Your one-time verification code for appointment reference {{referenceCode}} at Elite Hospital, Tirupati is: {{otpCode}}.\nThis code expires in {{expiresMinutes}} minutes. Never share this code with anyone.',
    allowedVariables: ['referenceCode', 'otpCode', 'expiresMinutes'],
  },

  // 8. General Enquiry Acknowledgement
  {
    id: '91000000-0000-4000-8000-000000000025',
    templateKey: 'enquiry_received_ack',
    purpose: 'enquiry_received',
    channel: 'whatsapp',
    locale: 'en',
    version: 1,
    externalTemplateName: 'eh_enquiry_received_en_v1',
    dltTemplateId: null,
    subjectTemplate: null,
    bodyTemplate:
      'Elite Hospital, Tirupati: Thank you for your enquiry (Ref: {{referenceCode}}, Category: {{categoryLabel}}). Our reception team will respond during hospital hours. Helpline: 077998 10077.',
    allowedVariables: ['referenceCode', 'categoryLabel'],
  },
  {
    id: '91000000-0000-4000-8000-000000000026',
    templateKey: 'enquiry_received_ack',
    purpose: 'enquiry_received',
    channel: 'email',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Enquiry Received (Ref: {{referenceCode}}) — Elite Hospital, Tirupati',
    bodyTemplate:
      'Dear {{contactName}},\n\nThank you for reaching out to Elite Hospital, Tirupati. We have recorded your enquiry (Reference: {{referenceCode}}, Category: {{categoryLabel}}). Our team will assist you shortly.\n\nReception: 077998 10077',
    allowedVariables: ['contactName', 'referenceCode', 'categoryLabel'],
  },

  // 9. Staff Operational Alert
  {
    id: '91000000-0000-4000-8000-000000000027',
    templateKey: 'staff_operational_alert',
    purpose: 'staff_operational_alert',
    channel: 'internal_staff',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Operational Alert: {{eventName}} ({{referenceCode}})',
    bodyTemplate:
      'Reception/Admin Alert [{{eventName}}]: Reference {{referenceCode}} ({{summaryTag}}). Review inside the Elite Hospital Admin Dashboard.',
    allowedVariables: ['eventName', 'referenceCode', 'summaryTag'],
  },

  // 10. Communication Failure Staff Alert
  {
    id: '91000000-0000-4000-8000-000000000028',
    templateKey: 'comm_failure_alert',
    purpose: 'communication_failure_alert',
    channel: 'internal_staff',
    locale: 'en',
    version: 1,
    externalTemplateName: null,
    dltTemplateId: null,
    subjectTemplate: 'Delivery Failure Alert: {{referenceCode}} ({{channel}})',
    bodyTemplate:
      'Communication Failure Alert: Event {{eventName}} for reference {{referenceCode}} could not be delivered via {{channel}} (Code: {{errorCode}}). Please check Patient Communication Status in Reception Desk.',
    allowedVariables: ['eventName', 'referenceCode', 'channel', 'errorCode'],
  },
];

export function buildSeedCommunicationTemplates(): CommunicationTemplateEntity[] {
  return APPROVED_BASELINE_TEMPLATE_SEEDS.map((seed) => ({
    id: seed.id,
    templateKey: seed.templateKey,
    purpose: seed.purpose,
    channel: seed.channel,
    locale: seed.locale,
    version: seed.version,
    approvalStatus: 'APPROVED',
    externalTemplateName: seed.externalTemplateName,
    dltTemplateId: seed.dltTemplateId,
    subjectTemplate: seed.subjectTemplate,
    bodyTemplate: seed.bodyTemplate,
    allowedVariables: [...seed.allowedVariables],
    approvedByStaffId: null,
    approvedAt: BASE_TIMESTAMP,
    createdAt: BASE_TIMESTAMP,
    updatedAt: BASE_TIMESTAMP,
  }));
}
