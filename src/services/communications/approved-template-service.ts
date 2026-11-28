import type { OutboxEventType } from '@/domain/appointments/types';
import type {
  CanonicalHospitalEventName,
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationTemplateEntity,
  RenderedTemplateMessage,
} from '@/domain/communications/types';
import { DomainError } from '@/domain/errors';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';
import type { Locale } from '@/types/i18n';

const GSM7_BASIC_CHARSET = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1BÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà".split(
    '',
  ),
);

const GSM7_EXTENDED_CHARSET = new Set('^{}\\[~]|€'.split(''));

/**
 * Counts SMS segments accurately distinguishing GSM-7 (160 / 153 septets)
 * from UCS-2 Unicode scripts such as Telugu (70 / 67 UTF-16 code units).
 */
export function calculateSmsSegments(text: string): {
  readonly isUnicode: boolean;
  readonly segmentCount: number;
  readonly unitLength: number;
} {
  if (!text) {
    return { isUnicode: false, segmentCount: 0, unitLength: 0 };
  }

  let gsmSeptets = 0;
  let isUnicode = false;

  for (const ch of text) {
    if (GSM7_BASIC_CHARSET.has(ch)) {
      gsmSeptets += 1;
    } else if (GSM7_EXTENDED_CHARSET.has(ch)) {
      gsmSeptets += 2;
    } else {
      isUnicode = true;
      break;
    }
  }

  if (isUnicode) {
    const codeUnits = text.length;
    const segmentCount = codeUnits <= 70 ? 1 : Math.ceil(codeUnits / 67);
    return { isUnicode: true, segmentCount, unitLength: codeUnits };
  }

  const segmentCount = gsmSeptets <= 160 ? 1 : Math.ceil(gsmSeptets / 153);
  return { isUnicode: false, segmentCount, unitLength: gsmSeptets };
}

export function normalizeCanonicalHospitalEventName(
  eventType: OutboxEventType | CanonicalHospitalEventName | string,
): CanonicalHospitalEventName | null {
  switch (eventType) {
    case 'AppointmentRequested':
      return 'AppointmentRequested';
    case 'AppointmentConfirmed':
      return 'AppointmentConfirmed';
    case 'AppointmentReminderDue':
      return 'AppointmentReminderDue';
    case 'AppointmentRescheduleProposed':
      return 'AppointmentRescheduleProposed';
    case 'AppointmentRescheduled':
    case 'AppointmentRescheduleAccepted':
      return 'AppointmentRescheduled';
    case 'AppointmentCancelled':
      return 'AppointmentCancelled';
    case 'AppointmentDeclined':
      return 'AppointmentDeclined';
    case 'AppointmentVerificationRequested':
      return 'AppointmentVerificationRequested';
    case 'HospitalEnquiryReceived':
    case 'EnquiryReceived':
      return 'HospitalEnquiryReceived';
    case 'HospitalEnquiryAssigned':
    case 'EnquiryStatusUpdated':
      return 'HospitalEnquiryAssigned';
    case 'ConsultantScheduleChanged':
    case 'ConsultantLeaveApproved':
      return 'ConsultantScheduleChanged';
    case 'CommunicationDeliveryFailed':
      return 'CommunicationDeliveryFailed';
    default:
      return null;
  }
}

export function mapEventToCommunicationPurpose(
  eventName: CanonicalHospitalEventName,
): CommunicationPurpose {
  switch (eventName) {
    case 'AppointmentRequested':
      return 'appointment_request_received';
    case 'AppointmentConfirmed':
      return 'appointment_confirmed';
    case 'AppointmentReminderDue':
      return 'appointment_reminder';
    case 'AppointmentRescheduleProposed':
      return 'appointment_reschedule_proposal';
    case 'AppointmentRescheduled':
      return 'appointment_rescheduled';
    case 'AppointmentCancelled':
    case 'AppointmentDeclined':
      return 'appointment_cancelled_or_declined';
    case 'AppointmentVerificationRequested':
      return 'appointment_verification_otp';
    case 'HospitalEnquiryReceived':
      return 'enquiry_received';
    case 'HospitalEnquiryAssigned':
    case 'ConsultantScheduleChanged':
      return 'staff_operational_alert';
    case 'CommunicationDeliveryFailed':
      return 'communication_failure_alert';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeTemplateValue(raw: string): string {
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

function extractPlaceholders(templateText: string): ReadonlyArray<string> {
  const keys = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let match: RegExpExecArray | null = null;
  while ((match = re.exec(templateText)) !== null) {
    if (match[1]) {
      keys.add(match[1]);
    }
  }
  return Array.from(keys).sort();
}

function assertNoUnresolvedPlaceholders(
  renderedText: string,
  fieldLabel: string,
  correlationId: string,
): void {
  if (/\{\{[^}]*\}\}/.test(renderedText)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: `Refusing to dispatch communication containing unresolved placeholders in ${fieldLabel}.`,
    });
  }
}

export interface BilingualTemplatePairValidationResult {
  readonly valid: boolean;
  readonly issues: ReadonlyArray<string>;
  readonly enPlaceholders: ReadonlyArray<string>;
  readonly tePlaceholders: ReadonlyArray<string>;
}

/**
 * Validates that English and Telugu templates both contain all required variables
 * and share matching placeholder names without exposing unapproved drafts.
 */
export function validateBilingualTemplatePair(input: {
  readonly enTemplate: Pick<
    CommunicationTemplateEntity,
    'templateKey' | 'approvalStatus' | 'bodyTemplate' | 'subjectTemplate' | 'allowedVariables'
  >;
  readonly teTemplate: Pick<
    CommunicationTemplateEntity,
    'templateKey' | 'approvalStatus' | 'bodyTemplate' | 'subjectTemplate' | 'allowedVariables'
  >;
  readonly requiredVariables?: ReadonlyArray<string>;
}): BilingualTemplatePairValidationResult {
  const issues: string[] = [];
  if (input.enTemplate.approvalStatus !== 'APPROVED') {
    issues.push(`English template ${input.enTemplate.templateKey} is not APPROVED.`);
  }
  if (input.teTemplate.approvalStatus !== 'APPROVED') {
    issues.push(`Telugu template ${input.teTemplate.templateKey} is not APPROVED.`);
  }

  const enPlaceholders = extractPlaceholders(
    `${input.enTemplate.subjectTemplate ?? ''} ${input.enTemplate.bodyTemplate}`,
  );
  const tePlaceholders = extractPlaceholders(
    `${input.teTemplate.subjectTemplate ?? ''} ${input.teTemplate.bodyTemplate}`,
  );

  const enAllowed = new Set(input.enTemplate.allowedVariables);
  const teAllowed = new Set(input.teTemplate.allowedVariables);

  for (const key of enPlaceholders) {
    if (!enAllowed.has(key)) {
      issues.push(`English template references undeclared placeholder {{${key}}}.`);
    }
  }
  for (const key of tePlaceholders) {
    if (!teAllowed.has(key)) {
      issues.push(`Telugu template references undeclared placeholder {{${key}}}.`);
    }
  }

  if (enPlaceholders.join(',') !== tePlaceholders.join(',')) {
    issues.push(
      `Placeholder parity mismatch between EN ([${enPlaceholders.join(',')}]) and TE ([${tePlaceholders.join(',')}]).`,
    );
  }

  for (const required of input.requiredVariables ?? []) {
    if (!enPlaceholders.includes(required)) {
      issues.push(`English template missing required parameter {{${required}}}.`);
    }
    if (!tePlaceholders.includes(required)) {
      issues.push(`Telugu template missing required parameter {{${required}}}.`);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    enPlaceholders,
    tePlaceholders,
  };
}

function interpolateApprovedTemplate(
  templateText: string,
  allowedVariables: ReadonlyArray<string>,
  providedParams: Readonly<Record<string, string>>,
  escapeForHtml: boolean,
  correlationId: string,
): string {
  const allowedSet = new Set(allowedVariables);
  return templateText.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_match, key: string) => {
    if (!allowedSet.has(key)) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId,
        internalMessage: `Disallowed template placeholder {{${key}}} encountered during rendering.`,
      });
    }
    const sanitized = sanitizeTemplateValue(providedParams[key] ?? '');
    return escapeForHtml ? escapeHtml(sanitized) : sanitized;
  });
}

export function renderFromApprovedTemplate(input: {
  readonly template: CommunicationTemplateEntity;
  readonly parameters: Readonly<Record<string, string>>;
  readonly correlationId: string;
}): RenderedTemplateMessage {
  if (input.template.approvalStatus !== 'APPROVED') {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: `Refusing to render non-approved template (${input.template.templateKey}:${input.template.approvalStatus}).`,
    });
  }

  const allowedParams: Record<string, string> = {};
  for (const key of input.template.allowedVariables) {
    allowedParams[key] = sanitizeTemplateValue(input.parameters[key] ?? '');
  }

  const subject = input.template.subjectTemplate
    ? interpolateApprovedTemplate(
        input.template.subjectTemplate,
        input.template.allowedVariables,
        allowedParams,
        false,
        input.correlationId,
      )
    : null;

  const bodyText = interpolateApprovedTemplate(
    input.template.bodyTemplate,
    input.template.allowedVariables,
    allowedParams,
    false,
    input.correlationId,
  );

  if (subject !== null) {
    assertNoUnresolvedPlaceholders(subject, 'subject', input.correlationId);
  }
  assertNoUnresolvedPlaceholders(bodyText, 'bodyText', input.correlationId);

  const bodyHtml =
    input.template.channel === 'email'
      ? `<div style="font-family:Inter,Arial,sans-serif;color:#0f172a;line-height:1.6;max-width:600px">${interpolateApprovedTemplate(
          input.template.bodyTemplate,
          input.template.allowedVariables,
          allowedParams,
          true,
          input.correlationId,
        )
          .split('\n\n')
          .map((para) => `<p style="margin:0 0 12px 0">${para.replace(/\n/g, '<br/>')}</p>`)
          .join('')}</div>`
      : null;

  const smsMetrics =
    input.template.channel === 'sms'
      ? calculateSmsSegments(bodyText)
      : { isUnicode: false, segmentCount: 0 };

  return {
    templateId: input.template.id,
    templateKey: input.template.templateKey,
    templateVersion: input.template.version,
    channel: input.template.channel,
    purpose: input.template.purpose,
    locale: input.template.locale,
    externalTemplateName: input.template.externalTemplateName,
    dltTemplateId: input.template.dltTemplateId,
    subject,
    bodyText,
    bodyHtml,
    parameterValues: allowedParams,
    smsSegmentCount: smsMetrics.segmentCount,
    isUnicodeSms: smsMetrics.isUnicode,
  };
}

export async function resolveAndRenderApprovedTemplate(input: {
  readonly communicationRepo: CommunicationRepository;
  readonly purpose: CommunicationPurpose;
  readonly channel: CommunicationChannelType;
  readonly locale: Locale;
  readonly parameters: Readonly<Record<string, string>>;
  readonly correlationId: string;
}): Promise<RenderedTemplateMessage> {
  const preferred = await input.communicationRepo.findApprovedTemplate({
    purpose: input.purpose,
    channel: input.channel,
    locale: input.locale,
  });

  const resolvedTemplate =
    preferred ??
    (input.locale === 'te'
      ? await input.communicationRepo.findApprovedTemplate({
          purpose: input.purpose,
          channel: input.channel,
          locale: 'en',
        })
      : null);

  if (!resolvedTemplate || resolvedTemplate.approvalStatus !== 'APPROVED') {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: `No approved template configured for purpose=${input.purpose} channel=${input.channel}.`,
    });
  }

  return renderFromApprovedTemplate({
    template: resolvedTemplate,
    parameters: input.parameters,
    correlationId: input.correlationId,
  });
}
