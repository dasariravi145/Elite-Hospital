import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  resolveSuggestedActionHref,
  sanitizeAssistantClientHref,
  sanitizeAssistantRenderText,
} from '@/lib/assistant/assistant-action-resolver';
import {
  AssistantConsultantCard,
  AssistantEmergencyMessage,
  AssistantHumanAssistance,
} from '@/components/chatbot/assistant-cards-and-safety';
import { AssistantMessageList } from '@/components/chatbot/assistant-message-list';

describe('Elite Care Assistant UI security, XSS prevention, and medical safety rendering', () => {
  it('blocks arbitrary external URLs, scripts, and protected routes while allowing preselected appointment handoffs', () => {
    expect(sanitizeAssistantClientHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeAssistantClientHref('data:text/html,<script>1</script>')).toBeNull();
    expect(sanitizeAssistantClientHref('https://evil.example/phish')).toBeNull();
    expect(sanitizeAssistantClientHref('//evil.example')).toBeNull();
    expect(sanitizeAssistantClientHref('/admin/users')).toBeNull();
    expect(sanitizeAssistantClientHref('/api/v1/chat/messages')).toBeNull();

    expect(sanitizeAssistantClientHref('/specialities/orthopaedics')).toBe(
      '/specialities/orthopaedics',
    );
    expect(sanitizeAssistantClientHref('tel:112')).toBe('tel:112');

    const bookingLink = resolveSuggestedActionHref(
      { code: 'BOOK_APPOINTMENT', href: '/appointments' },
      { specialitySlug: 'orthopaedics', consultantSlug: 'dr-ramesh-ortho' },
    );
    expect(bookingLink.href).toBe(
      '/appointments?speciality=orthopaedics&consultant=dr-ramesh-ortho',
    );
    expect(bookingLink.isExternal).toBe(false);
  });

  it('strips dangerous HTML from untrusted message text and renders verified cards and emergency/human guidance safely', () => {
    const clean = sanitizeAssistantRenderText(
      'Hello <script>alert("xss")</script><b>Hospital</b> guide.',
    );
    expect(clean).toBe('Hello Hospital guide.');

    const listHtml = renderToStaticMarkup(
      <AssistantMessageList
        locale="en"
        messages={[
          {
            id: 'msg-xss',
            role: 'assistant',
            responseId: 'resp_xss',
            text: '<img src=x onerror=alert(1)>Please call 112 immediately for emergencies.',
            locale: 'en',
            answerType: 'EMERGENCY_GUIDANCE',
            safetyClassification: 'EMERGENCY_REDIRECT',
            createdAtIso: '2026-11-26T10:00:00.000Z',
          },
        ]}
        isSending={false}
        retryableError={{
          failedMessage: 'Timings',
          displayMessage: 'Network timeout occurred.',
          errorCode: 'TIMEOUT',
          canRetry: true,
        }}
        feedbackByResponseId={{}}
        onRetryError={vi.fn()}
        onCancelRequest={vi.fn()}
        onSubmitFeedback={vi.fn()}
      />,
    );

    expect(listHtml).not.toContain('<script');
    expect(listHtml).not.toContain('<img');
    expect(listHtml).not.toContain('onerror');
    expect(listHtml).toContain('role="alert"');
    expect(listHtml).toContain('href="tel:112"');
    expect(listHtml).toContain('Retry request');
  });

  it('renders verified consultant card, 112 emergency guidance, and reception handover accurately', () => {
    const consultantHtml = renderToStaticMarkup(
      <AssistantConsultantCard
        locale="en"
        card={{
          id: 'doc-1',
          slug: 'dr-suresh-ortho',
          fullName: 'Suresh Kumar',
          approvedTitle: 'Dr.',
          designation: { en: 'Consultant Orthopaedic Surgeon', te: 'ఆర్థోపెడిక్ సర్జన్' },
          primarySpecialitySlug: 'orthopaedics',
          primarySpecialityName: { en: 'Orthopaedics', te: 'ఆర్థోపెడిక్స్' },
          qualifications: 'MS (Orthopaedics)',
          portraitAssetKey: null,
          verificationStatus: 'verified',
          appointmentRequestEligible: true,
          profileHref: '/doctors/dr-suresh-ortho',
          bookAppointmentHref: '/appointments?speciality=orthopaedics&consultant=dr-suresh-ortho',
        }}
      />,
    );
    expect(consultantHtml).toContain('Dr. Suresh Kumar');
    expect(consultantHtml).toContain('MS (Orthopaedics)');
    expect(consultantHtml).toContain('/doctors/dr-suresh-ortho');
    expect(consultantHtml).toContain('/appointments?speciality=orthopaedics&amp;consultant=dr-suresh-ortho');

    const emergencyHtml = renderToStaticMarkup(<AssistantEmergencyMessage locale="te" />);
    expect(emergencyHtml).toContain('112');
    expect(emergencyHtml).toContain('24 గంటల ఎమర్జెన్సీ సేవలు ఆన్‌లైన్‌లో ధృవీకరించబడలేదు');

    const humanHtml = renderToStaticMarkup(<AssistantHumanAssistance locale="en" />);
    expect(humanHtml).toContain('077998 10077');
    expect(humanHtml).toContain('/contact');
    // No unconfigured WhatsApp chat triggers
    expect(humanHtml.toLowerCase()).not.toContain('whatsapp');
  });
});
