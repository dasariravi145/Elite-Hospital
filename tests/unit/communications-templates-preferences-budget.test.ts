import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import type { CommunicationPreferencesEntity } from '@/domain/appointments/types';
import {
  calculateSmsSegments,
  normalizeCanonicalHospitalEventName,
  renderFromApprovedTemplate,
  resolveAndRenderApprovedTemplate,
} from '@/services/communications/approved-template-service';
import {
  evaluateChannelEligibility,
  maskCommunicationDestination,
  normalizeIndianPhoneE164,
  sha256Hex,
} from '@/services/communications/channel-selection-policy';
import {
  buildCostPolicyFromEnv,
  getIstDateKey,
  getIstMonthKey,
  reserveBudgetForMessage,
} from '@/services/communications/communication-budget-service';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

describe('Prompt 21 — Approved Bilingual Templates, Channel Selection, SMS Segments & Budget Caps', () => {
  it('separates appointment requests from confirmed appointments in approved EN and TE templates', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const commRepo = uow.getReadRepositories().communications;

    const reqEn = await resolveAndRenderApprovedTemplate({
      communicationRepo: commRepo,
      purpose: 'appointment_request_received',
      channel: 'whatsapp',
      locale: 'en',
      parameters: {
        referenceCode: 'EH-2026-0001',
        specialityName: 'Orthopaedics',
        requestedDate: 'Mon, 30 Nov 2026',
        sessionLabel: 'Morning Session',
        trackingUrl: 'https://elitehospital.example/en/appointments/manage?ref=EH-2026-0001',
      },
      correlationId: 'corr-tpl-01',
    });

    expect(reqEn.bodyText).toContain('awaiting reception confirmation');
    expect(reqEn.bodyText).toContain('not a confirmed booking');

    const reqTe = await resolveAndRenderApprovedTemplate({
      communicationRepo: commRepo,
      purpose: 'appointment_request_received',
      channel: 'whatsapp',
      locale: 'te',
      parameters: {
        referenceCode: 'EH-2026-0001',
        specialityName: 'ఎముకలు మరియు కీళ్ల వైద్యం',
        requestedDate: '30 నవం 2026',
        sessionLabel: 'ఉదయం సెషన్',
        trackingUrl: 'https://elitehospital.example/te/appointments/manage?ref=EH-2026-0001',
      },
      correlationId: 'corr-tpl-02',
    });

    expect(reqTe.bodyText).toContain('ఇంకా నిర్ధారించబడిన బుకింగ్ కాదు');

    const proposalEn = await resolveAndRenderApprovedTemplate({
      communicationRepo: commRepo,
      purpose: 'appointment_reschedule_proposal',
      channel: 'email',
      locale: 'en',
      parameters: {
        patientName: 'Srinivas Rao',
        referenceCode: 'EH-2026-0001',
        proposedDate: 'Tue, 01 Dec 2026',
        timeWindowIst: '10:30 AM – 10:45 AM IST',
        consultantName: 'Dr. Test Consultant',
        trackingUrl: 'https://elitehospital.example/en/appointments/manage?ref=EH-2026-0001',
      },
      correlationId: 'corr-tpl-03',
    });

    expect(proposalEn.bodyText).toContain('NOT confirmed until you respond');
    expect(proposalEn.bodyHtml).toContain('NOT confirmed until you respond');
  });

  it('rejects unapproved draft templates and escapes HTML parameters', () => {
    expect(() =>
      renderFromApprovedTemplate({
        template: {
          id: 'tpl-draft',
          templateKey: 'custom_unapproved',
          purpose: 'appointment_confirmed',
          channel: 'email',
          locale: 'en',
          version: 1,
          approvalStatus: 'DRAFT',
          externalTemplateName: null,
          dltTemplateId: null,
          subjectTemplate: 'Hello',
          bodyTemplate: 'Hi {{patientName}}',
          allowedVariables: ['patientName'],
          approvedByStaffId: null,
          approvedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        parameters: { patientName: 'Test' },
        correlationId: 'corr-draft-reject',
      }),
    ).toThrow(/non-approved template/i);

    expect(() =>
      renderFromApprovedTemplate({
        template: {
          id: 'tpl-approved-disallowed',
          templateKey: 'xss_guard',
          purpose: 'appointment_confirmed',
          channel: 'email',
          locale: 'en',
          version: 1,
          approvalStatus: 'APPROVED',
          externalTemplateName: null,
          dltTemplateId: null,
          subjectTemplate: 'Ref {{referenceCode}}',
          bodyTemplate: 'Hello {{patientName}} {{ignoredInjectedVar}}',
          allowedVariables: ['referenceCode', 'patientName'],
          approvedByStaffId: null,
          approvedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        parameters: {
          referenceCode: 'EH-001',
          patientName: 'Sita',
          ignoredInjectedVar: 'SHOULD_NOT_RENDER',
        },
        correlationId: 'corr-disallowed-placeholder',
      }),
    ).toThrow(/Disallowed template placeholder/i);

    const rendered = renderFromApprovedTemplate({
      template: {
        id: 'tpl-approved-xss',
        templateKey: 'xss_guard',
        purpose: 'appointment_confirmed',
        channel: 'email',
        locale: 'en',
        version: 1,
        approvalStatus: 'APPROVED',
        externalTemplateName: null,
        dltTemplateId: null,
        subjectTemplate: 'Ref {{referenceCode}}',
        bodyTemplate: 'Hello {{patientName}}',
        allowedVariables: ['referenceCode', 'patientName'],
        approvedByStaffId: null,
        approvedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      parameters: {
        referenceCode: 'EH-001',
        patientName: '<script>alert(1)</script>',
        ignoredInjectedVar: 'SHOULD_NOT_RENDER',
      },
      correlationId: 'corr-xss-guard',
    });

    expect(rendered.bodyHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(rendered.bodyText).not.toContain('SHOULD_NOT_RENDER');
  });

  it('calculates SMS segments differently for GSM-7 English vs UCS-2 Telugu Unicode', () => {
    const englishShort = calculateSmsSegments(
      'Elite Hospital Tirupati: Appt EH-2026-0001 CONFIRMED on 01 Dec 2026.',
    );
    expect(englishShort.isUnicode).toBe(false);
    expect(englishShort.segmentCount).toBe(1);

    const teluguMessage =
      'ఎలైట్ హాస్పిటల్ తిరుపతి: మీ అపాయింట్‌మెంట్ EH-2026-0001 నిర్ధారించబడింది. సహాయం కోసం 077998 10077 కు కాల్ చేయండి.';
    const teluguSegments = calculateSmsSegments(teluguMessage);
    expect(teluguSegments.isUnicode).toBe(true);
    expect(teluguSegments.segmentCount).toBeGreaterThanOrEqual(2);
  });

  it('enforces consent preferences, suppressions, anonymization, and single primary channel rule', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const commRepo = uow.getReadRepositories().communications;

    const fullConsentPrefs: CommunicationPreferencesEntity = {
      id: 'pref-1',
      patientId: 'pat-1',
      allowPhoneCalls: true,
      allowSms: true,
      allowEmail: true,
      allowWhatsappTransactional: true,
      allowMarketingCommunications: false,
      preferredLanguage: 'te',
      consentVersion: 'v1',
      updatedAt: new Date(),
      version: 1,
    };

    const selected = await evaluateChannelEligibility({
      communicationRepo: commRepo,
      purpose: 'appointment_confirmed',
      preferredLanguage: 'en',
      isPatientAnonymized: false,
      phoneE164: '+919876543210',
      email: 'patient@example.com',
      preferences: fullConsentPrefs,
      flags: {
        communicationsEnabled: true,
        whatsappEnabled: true,
        emailEnabled: true,
        smsEnabled: true,
        whatsappConfigured: true,
        emailConfigured: true,
        smsConfigured: true,
      },
    });

    // Selects WhatsApp as single primary channel, falling back cleanly if suppressed
    expect(selected.eligible).toBe(true);
    expect(selected.selectedChannel).toBe('whatsapp');
    expect(selected.selectedLocale).toBe('te');

    // Suppress WhatsApp number -> falls back cleanly to email, NOT both!
    await commRepo.upsertSuppression({
      channel: 'whatsapp',
      destinationHash: await sha256Hex('+919876543210'),
      destinationMasked: maskCommunicationDestination('whatsapp', '+919876543210'),
      reason: 'patient_opt_out',
      active: true,
      sourceEventKey: 'wa-stop-test',
      now: new Date(),
    });

    const afterSuppression = await evaluateChannelEligibility({
      communicationRepo: commRepo,
      purpose: 'appointment_confirmed',
      preferredLanguage: 'en',
      isPatientAnonymized: false,
      phoneE164: '9876543210',
      email: 'patient@example.com',
      preferences: fullConsentPrefs,
      flags: {
        communicationsEnabled: true,
        whatsappEnabled: true,
        emailEnabled: true,
        smsEnabled: true,
        whatsappConfigured: true,
        emailConfigured: true,
        smsConfigured: true,
      },
    });

    expect(afterSuppression.eligible).toBe(true);
    expect(afterSuppression.selectedChannel).toBe('email');
    expect(afterSuppression.suppressionHit).toBe(true);

    // Anonymized patient must never be contacted externally
    const anonymized = await evaluateChannelEligibility({
      communicationRepo: commRepo,
      purpose: 'appointment_confirmed',
      preferredLanguage: 'en',
      isPatientAnonymized: true,
      phoneE164: '+919876543210',
      email: 'patient@example.com',
      preferences: fullConsentPrefs,
      flags: {
        communicationsEnabled: true,
        whatsappEnabled: true,
        emailEnabled: true,
        smsEnabled: true,
        whatsappConfigured: true,
        emailConfigured: true,
        smsConfigured: true,
      },
    });
    expect(anonymized.eligible).toBe(false);
    expect(anonymized.selectedChannel).toBeNull();
  });

  it('normalizes Indian E.164 numbers, masks PII cleanly, and maps event aliases', () => {
    expect(normalizeIndianPhoneE164('098765 43210')).toBe('+919876543210');
    expect(maskCommunicationDestination('whatsapp', '+919876543210')).toBe(
      '+91••••3210',
    );
    expect(maskCommunicationDestination('email', 'srinivas@example.com')).toBe(
      'sr***@example.com',
    );
    expect(normalizeCanonicalHospitalEventName('EnquiryReceived')).toBe(
      'HospitalEnquiryReceived',
    );
    expect(normalizeCanonicalHospitalEventName('AppointmentRescheduleAccepted')).toBe(
      'AppointmentRescheduled',
    );
  });

  it('enforces IST daily count limit and monthly INR budget limit atomically', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const commRepo = uow.getReadRepositories().communications;
    const now = new Date('2026-11-26T18:45:00.000Z'); // IST = 2026-11-27 00:15
    expect(getIstDateKey(now)).toBe('2026-11-27');
    expect(getIstMonthKey(now)).toBe('2026-11');

    const policy = buildCostPolicyFromEnv({
      COMMUNICATION_DAILY_LIMIT: 2,
      COMMUNICATION_MONTHLY_COST_LIMIT_INR: 1.5,
      COMMUNICATION_WHATSAPP_ESTIMATED_INR: 0.85,
      COMMUNICATION_SMS_SEGMENT_ESTIMATED_INR: 0.25,
      COMMUNICATION_EMAIL_ESTIMATED_INR: 0.05,
    });

    const r1 = await reserveBudgetForMessage({
      communicationRepo: commRepo,
      channel: 'whatsapp',
      smsSegmentCount: 0,
      policy,
      now,
    });
    expect(r1.allowed).toBe(true);
    expect(r1.estimatedCostInr).toBe(0.85);

    const r2 = await reserveBudgetForMessage({
      communicationRepo: commRepo,
      channel: 'whatsapp',
      smsSegmentCount: 0,
      policy,
      now,
    });
    expect(r2.allowed).toBe(false);
    expect(r2.reason).toBe('monthly_cost_limit_reached');

    // Lower-cost email still fits remaining 0.65 INR monthly headroom and daily slot #2
    const r3 = await reserveBudgetForMessage({
      communicationRepo: commRepo,
      channel: 'email',
      smsSegmentCount: 0,
      policy,
      now,
    });
    expect(r3.allowed).toBe(true);

    // 3rd external attempt hits daily_limit_reached = 2
    const r4 = await reserveBudgetForMessage({
      communicationRepo: commRepo,
      channel: 'email',
      smsSegmentCount: 0,
      policy,
      now,
    });
    expect(r4.allowed).toBe(false);
    expect(r4.reason).toBe('daily_limit_reached');

    // Internal staff alert bypasses paid quota cleanly
    const staffBudget = await reserveBudgetForMessage({
      communicationRepo: commRepo,
      channel: 'internal_staff',
      smsSegmentCount: 0,
      policy,
      now,
    });
    expect(staffBudget.allowed).toBe(true);
    expect(staffBudget.estimatedCostInr).toBe(0);
  });
});
