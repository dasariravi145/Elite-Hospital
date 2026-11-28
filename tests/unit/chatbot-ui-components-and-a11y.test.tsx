import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '@/hooks/use-language';
import { DEFAULT_PUBLIC_CHAT_CONFIG } from '@/hooks/use-assistant-conversation';
import { AssistantChatPanel } from '@/components/chatbot/assistant-chat-panel';
import { AssistantLauncher } from '@/components/chatbot/assistant-launcher';
import { AssistantWelcomePrompt } from '@/components/chatbot/assistant-welcome-prompt';
import { AssistantQuickActions } from '@/components/chatbot/assistant-quick-actions';
import { EliteCareAssistant } from '@/components/chatbot/elite-care-assistant';
import { isSensitiveAssistantHiddenRoute } from '@/lib/assistant/assistant-action-resolver';

describe('Elite Care Assistant UI components, Telugu localisation, and accessibility semantics', () => {
  it('excludes assistant launcher on sensitive admin, auth, and tracking routes while allowing public pages', () => {
    expect(isSensitiveAssistantHiddenRoute('/admin')).toBe(true);
    expect(isSensitiveAssistantHiddenRoute('/admin/appointments')).toBe(true);
    expect(isSensitiveAssistantHiddenRoute('/appointments/track')).toBe(true);
    expect(isSensitiveAssistantHiddenRoute('/appointments/manage/123')).toBe(true);
    expect(isSensitiveAssistantHiddenRoute('/login')).toBe(true);
    expect(isSensitiveAssistantHiddenRoute('/verify')).toBe(true);
    expect(isSensitiveAssistantHiddenRoute('/')).toBe(false);
    expect(isSensitiveAssistantHiddenRoute('/specialities/orthopaedics')).toBe(false);
    expect(isSensitiveAssistantHiddenRoute('/doctors')).toBe(false);
    expect(isSensitiveAssistantHiddenRoute('/appointments')).toBe(false);

    const hiddenHtml = renderToStaticMarkup(
      <LanguageProvider>
        <EliteCareAssistant isSensitiveRoute />
      </LanguageProvider>,
    );
    expect(hiddenHtml).toBe('');
  });

  it('renders accessible launcher, once-per-session welcome prompt, and quick actions in EN & TE', () => {
    const launcherHtml = renderToStaticMarkup(
      <AssistantLauncher
        locale="en"
        isOpen={false}
        isMinimised={false}
        panelId="assistant-panel-1"
        onToggle={vi.fn()}
      />,
    );
    expect(launcherHtml).toContain('aria-expanded="false"');
    expect(launcherHtml).toContain('aria-controls="assistant-panel-1"');
    expect(launcherHtml).toContain('Care Assistant');

    const welcomeTe = renderToStaticMarkup(
      <AssistantWelcomePrompt
        locale="te"
        visible
        onOpenAssistant={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    expect(welcomeTe).toContain('ఎలైట్ హాస్పిటల్కు స్వాగతం');
    expect(welcomeTe).toContain('font-telugu');

    const quickHtml = renderToStaticMarkup(<AssistantQuickActions locale="en" />);
    expect(quickHtml).toContain('/appointments');
    expect(quickHtml).toContain('/doctors');
    expect(quickHtml).toContain('/specialities');
    expect(quickHtml).toContain('aria-expanded="false"');
  });

  it('renders responsive dialog panel with AI disclosure, capability indicator, loading state, and zero file uploads', () => {
    const panelHtml = renderToStaticMarkup(
      <AssistantChatPanel
        panelId="eh-panel"
        isOpen
        locale="en"
        onChangeLocale={vi.fn()}
        configuration={DEFAULT_PUBLIC_CHAT_CONFIG}
        capabilityState="DETERMINISTIC_ONLY"
        messages={[
          {
            id: 'm1',
            role: 'patient',
            text: 'Tell me about Orthopaedics',
            locale: 'en',
            createdAtIso: '2026-11-26T10:00:00.000Z',
          },
          {
            id: 'm2',
            role: 'assistant',
            responseId: 'resp_1',
            text: 'Elite Hospital lists Orthopaedics consultations for bone and joint care.',
            locale: 'en',
            answerType: 'OPERATIONAL_INFORMATION',
            safetyClassification: 'SAFE_INFORMATIONAL',
            specialityCards: [
              {
                slug: 'orthopaedics',
                name: { en: 'Orthopaedics', te: 'ఆర్థోపెడిక్స్' },
                summary: {
                  en: 'Bone and joint consultations.',
                  te: 'ఎముకలు మరియు కీళ్ల సంప్రదింపులు.',
                },
                verificationStatus: 'provisional',
                appointmentRequestEligible: true,
                detailHref: '/specialities/orthopaedics',
                bookAppointmentHref: '/appointments?speciality=orthopaedics',
              },
            ],
            citations: [
              {
                citationId: 'C1',
                sourceTitle: 'Orthopaedics Department',
                sectionTitle: 'Overview',
                publicUrl: '/specialities/orthopaedics',
                verifiedAtIso: null,
                contentType: 'speciality_profile',
              },
            ],
            createdAtIso: '2026-11-26T10:00:01.000Z',
          },
        ]}
        isSending
        retryableError={null}
        feedbackByResponseId={{}}
        onSendMessage={vi.fn()}
        onRetryError={vi.fn()}
        onCancelRequest={vi.fn()}
        onStartNewConversation={vi.fn()}
        onSubmitFeedback={vi.fn()}
        onMinimize={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(panelHtml).toContain('role="dialog"');
    expect(panelHtml).toContain('Elite Care Assistant');
    expect(panelHtml).toContain('AI Hospital Guide');
    // Must never expose fabricated online clinician claims
    expect(panelHtml).not.toContain('Doctor Online');
    expect(panelHtml).not.toContain('Live Agent Online');
    // Verify zero file uploads in composer
    expect(panelHtml).not.toContain('type="file"');
    // Verify speciality card preselection link & neutral loading indicator
    expect(panelHtml).toContain('/appointments?speciality=orthopaedics');
    expect(panelHtml).toContain('Finding relevant hospital information...');
    // Verify privacy reminder & language toggle accessibility
    expect(panelHtml).toContain('aria-pressed="true"');
    expect(panelHtml).toContain('Please do not share OTPs');
  });
});
