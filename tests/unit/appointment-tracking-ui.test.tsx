import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AppointmentLifecycleStatus } from '@/domain/appointments/types';
import { APPOINTMENT_LIFECYCLE_STATUSES } from '@/domain/appointments/types';
import { AppointmentManagementPanel } from '@/components/appointments/tracking/appointment-management-panel';
import { AppointmentStatusHeader } from '@/components/appointments/tracking/appointment-status-header';
import { AppointmentStatusTimeline } from '@/components/appointments/tracking/appointment-status-timeline';
import { AppointmentSummaryAndPrep } from '@/components/appointments/tracking/appointment-summary-and-prep';
import { AppointmentTrackingFlow } from '@/components/appointments/tracking/appointment-tracking-flow';
import { ConfirmedAppointmentPanel } from '@/components/appointments/tracking/confirmed-appointment-panel';
import { OtpVerificationForm } from '@/components/appointments/tracking/otp-verification-form';
import { ReferenceVerificationForm } from '@/components/appointments/tracking/reference-verification-form';
import { RescheduleProposalPanel } from '@/components/appointments/tracking/reschedule-proposal-panel';
import { TrackingIntro } from '@/components/appointments/tracking/tracking-intro';
import { TrackingUnavailableState } from '@/components/appointments/tracking/tracking-unavailable-state';
import { createInitialTrackingState } from '@/features/appointments/tracking-state';
import { LanguageProvider } from '@/hooks/use-language';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/appointments/status',
}));

function makeStatusDto(
  status: AppointmentLifecycleStatus,
  overrides?: Partial<PatientAppointmentStatusDTO>,
): PatientAppointmentStatusDTO {
  return {
    referenceCode: 'EH-20261130-ABCD1234',
    status,
    statusTranslationKey: `statuses.${status.toLowerCase()}`,
    statusHeadline: `Status ${status}`,
    specialitySlug: 'orthopaedics',
    specialityName: 'Orthopaedics',
    requestedConsultantDisplayName: 'Dr. Verified Ortho',
    confirmedConsultantDisplayName: status === 'CONFIRMED' ? 'Dr. Verified Ortho' : null,
    consultationType: 'in_person',
    preferredDate: '2026-11-30',
    preferredSession: 'MORNING',
    confirmedDateIso: status === 'CONFIRMED' ? '2026-11-30' : null,
    confirmedStartAtIso: status === 'CONFIRMED' ? '2026-11-30T04:30:00.000Z' : null,
    confirmedEndAtIso: status === 'CONFIRMED' ? '2026-11-30T04:45:00.000Z' : null,
    statusHistory: [],
    pendingRescheduleProposal: null,
    pendingChangeRequests: [],
    changeRequests: [],
    managementEligibility: {
      canRequestCancellation: status === 'REQUESTED' || status === 'CONFIRMED',
      cancellationEffect: status === 'CONFIRMED' ? 'review_required' : 'immediate',
      canRequestReschedule: status === 'CONFIRMED',
      canRespondToRescheduleProposal: status === 'RESCHEDULE_PROPOSED',
    },
    nextStepGuidance: 'Sample hospital guidance message.',
    ...overrides,
  };
}

describe('Prompt 13 Appointment Tracking UI Components (All 10 Statuses, Verification, Accessibility & Localization)', () => {
  it('renders intro, unavailable state, lost reference guidance, and accessible single-input OTP screen', () => {
    const refHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <TrackingIntro locale="en" />
        <TrackingUnavailableState locale="en" />
        <ReferenceVerificationForm
          referenceCodeInput=""
          selectedChannel="sms"
          operationalChannels={['sms']}
          honeypot=""
          requestInProgress={false}
          errorBanner={null}
          locale="en"
          onChangeReference={() => {}}
          onSelectChannel={() => {}}
          onChangeHoneypot={() => {}}
          onSubmitRequestOtp={() => {}}
        />
      </LanguageProvider>,
    );

    expect(refHtml).toContain('MANAGE YOUR APPOINTMENT');
    expect(refHtml).toContain('Stay informed about your hospital visit.');
    expect(refHtml).toContain('Let our reception team assist you.');
    expect(refHtml).toContain('Can&#x27;t find your appointment reference?');
    expect(refHtml).toContain('SMS Verification Code');
    expect(refHtml).not.toContain('WhatsApp Verification Code');

    const otpHtml = renderToStaticMarkup(
      <OtpVerificationForm
        referenceCode="EH-20261130-ABCD1234"
        challenge={{
          challengeId: '11111111-1111-4111-8111-111111111111',
          channel: 'sms',
          expiresAtEpochMs: Date.now() + 300_000,
          resendAllowedAtEpochMs: Date.now() + 45_000,
          maxAttempts: 5,
          genericNotice: 'Sent',
        }}
        otpCodeInput=""
        confirmInProgress={false}
        resendInProgress={false}
        errorBanner={null}
        locale="te"
        onChangeOtp={() => {}}
        onSubmitVerifyOtp={() => {}}
        onResendOtp={() => {}}
        onBackToReference={() => {}}
      />,
    );

    expect(otpHtml).toMatch(/autocomplete="one-time-code"/i);
    expect(otpHtml).toMatch(/inputmode="numeric"/i);
    expect(otpHtml).toContain('ధృవీకరణ కోడ్');
  });

  it('renders every backend appointment lifecycle status cleanly in English and Telugu without inventing milestones', () => {
    for (const status of APPOINTMENT_LIFECYCLE_STATUSES) {
      const dto = makeStatusDto(status);
      const htmlEn = renderToStaticMarkup(
        <AppointmentStatusHeader
          appointment={dto}
          statusRefreshing={false}
          locale="en"
          onRefreshStatus={() => {}}
          onEndSecureSession={() => {}}
        />,
      );
      expect(htmlEn).toContain('EH-20261130-ABCD1234');
      expect(htmlEn).toContain('End Secure Session');
    }

    const htmlTe = renderToStaticMarkup(
      <AppointmentStatusHeader
        appointment={makeStatusDto('CONFIRMED')}
        statusRefreshing={false}
        locale="te"
        onRefreshStatus={() => {}}
        onEndSecureSession={() => {}}
      />,
    );
    expect(htmlTe).toContain('అపాయింట్మెంట్ నిర్ధారించబడింది');
    expect(htmlTe).toContain('సురక్షిత సెషన్ను ముగించండి');

    // Empty statusHistory renders ONLY verified current status without synthetic timestamps
    const emptyTimelineHtml = renderToStaticMarkup(
      <AppointmentStatusTimeline appointment={makeStatusDto('REQUESTED')} locale="en" />,
    );
    expect(emptyTimelineHtml).toContain('Request Received');
    expect(emptyTimelineHtml).not.toContain('Consultation Confirmed');
  });

  it('renders confirmed appointment ICS export, proposal comparison, cancellation dialog, and tracking boot shell', () => {
    const confirmedDto = makeStatusDto('CONFIRMED');
    const confirmedHtml = renderToStaticMarkup(
      <>
        <ConfirmedAppointmentPanel appointment={confirmedDto} locale="en" />
        <AppointmentSummaryAndPrep appointment={confirmedDto} locale="en" />
      </>,
    );
    expect(confirmedHtml).toContain('Download Calendar Event (.ics)');
    expect(confirmedHtml).toContain('Get Directions');
    expect(confirmedHtml).toContain('Carry your appointment reference number');

    const proposedDto = makeStatusDto('RESCHEDULE_PROPOSED', {
      pendingRescheduleProposal: {
        proposalId: 'prop-1',
        proposedConsultantDisplayName: 'Dr. Verified Ortho',
        proposedDate: '2026-12-02',
        proposedSession: 'evening',
        proposedStartAtIso: '2026-12-02T11:00:00.000Z',
        proposedEndAtIso: '2026-12-02T11:15:00.000Z',
        expiresAtIso: '2035-12-02T10:00:00.000Z',
        expectedAppointmentVersion: 2,
      },
    });
    const proposalHtml = renderToStaticMarkup(
      <RescheduleProposalPanel
        appointment={proposedDto}
        proposalMutation={{
          outcome: 'idle',
          message: null,
          idempotencyKey: 'idemp-prop-key-123456',
        }}
        locale="en"
        onRespondProposal={() => {}}
      />,
    );
    expect(proposalHtml).toContain('Accept Proposed Appointment');
    expect(proposalHtml).toContain('Decline Proposal');

    const trackingState = {
      ...createInitialTrackingState(),
      activeManagementPanel: 'cancel' as const,
    };
    const manageHtml = renderToStaticMarkup(
      <AppointmentManagementPanel
        appointment={confirmedDto}
        state={trackingState}
        serverTodayIst="2026-11-26"
        bookingWindowDays={30}
        locale="en"
        onSetPanel={() => {}}
        onChangeCancelReason={() => {}}
        onSubmitCancellation={() => {}}
        onSelectRescheduleDate={() => {}}
        onSelectRescheduleSession={() => {}}
        onSubmitRescheduleRequest={() => {}}
      />,
    );
    expect(manageHtml).toContain('Submitting a cancellation request does not necessarily cancel');

    const reschedState = {
      ...createInitialTrackingState(),
      activeManagementPanel: 'reschedule' as const,
      rescheduleAlternativeDate: '2026-12-03',
    };
    const reschedHtml = renderToStaticMarkup(
      <AppointmentManagementPanel
        appointment={confirmedDto}
        state={reschedState}
        serverTodayIst="2026-11-26"
        bookingWindowDays={30}
        locale="en"
        onSetPanel={() => {}}
        onChangeCancelReason={() => {}}
        onSubmitCancellation={() => {}}
        onSelectRescheduleDate={() => {}}
        onSelectRescheduleSession={() => {}}
        onSubmitRescheduleRequest={() => {}}
      />,
    );
    expect(reschedHtml).toContain(
      'Your existing confirmed appointment remains unchanged until the hospital completes the rescheduling process.',
    );
    expect(reschedHtml).toContain('Morning Session');

    const bootHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentTrackingFlow serverTodayIst="2026-11-26" />
      </LanguageProvider>,
    );
    expect(bootHtml).toContain('Checking verification service availability');
  });
});
