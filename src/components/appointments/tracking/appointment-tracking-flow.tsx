'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, Phone, ShieldAlert } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { OTP_SECURITY_POLICY } from '@/config/security';
import { mapAppointmentTrackingError } from '@/features/appointments/tracking-error-mapper';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import {
  appointmentTrackingReducer,
  consumeTransientReferenceHandoff,
  createInitialTrackingState,
} from '@/features/appointments/tracking-state';
import { useLanguage } from '@/hooks/use-language';
import {
  confirmAppointmentVerification,
  fetchBookingConfiguration,
  fetchVerifiedAppointmentStatus,
  requestAppointmentVerification,
  respondToRescheduleProposal,
  submitCancellationRequest,
  submitRescheduleRequest,
  terminatePatientSession,
  type PublicBookingConfigurationDTO,
} from '@/lib/api/client-contracts';
import { AppointmentManagementPanel } from '@/components/appointments/tracking/appointment-management-panel';
import { AppointmentStatusHeader } from '@/components/appointments/tracking/appointment-status-header';
import { AppointmentStatusTimeline } from '@/components/appointments/tracking/appointment-status-timeline';
import { AppointmentSummaryAndPrep } from '@/components/appointments/tracking/appointment-summary-and-prep';
import { ConfirmedAppointmentPanel } from '@/components/appointments/tracking/confirmed-appointment-panel';
import { OtpVerificationForm } from '@/components/appointments/tracking/otp-verification-form';
import { ReferenceVerificationForm } from '@/components/appointments/tracking/reference-verification-form';
import { RescheduleProposalPanel } from '@/components/appointments/tracking/reschedule-proposal-panel';
import { TrackingUnavailableState } from '@/components/appointments/tracking/tracking-unavailable-state';
import { Button } from '@/components/ui/button';

export interface AppointmentTrackingFlowProps {
  readonly serverTodayIst: string;
}

/**
 * Interactive appointment tracking & self-service management orchestrator.
 * Security invariants:
 * - Zero polling; status is retrieved only on demand after OTP cookie issuance
 * - All requests cancelled on unmount or explicit "End Secure Session"
 * - Private state is purged cleanly upon expiry (`401`) or termination
 * - Zero PII stored in URL query strings, localStorage, or sessionStorage
 */
export function AppointmentTrackingFlow({
  serverTodayIst,
}: AppointmentTrackingFlowProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const [state, dispatch] = useReducer(
    appointmentTrackingReducer,
    undefined,
    () => createInitialTrackingState(null),
  );

  const [config, setConfig] = useState<PublicBookingConfigurationDTO | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configFailed, setConfigFailed] = useState(false);

  const activeAbortRef = useRef<AbortController | null>(null);
  const dashboardTopRef = useRef<HTMLDivElement | null>(null);

  // Consume strictly volatile in-memory handoff from Prompt 12 Acknowledgement (if navigated via SPA)
  useEffect(() => {
    const handoffRef = consumeTransientReferenceHandoff();
    if (handoffRef) {
      dispatch({ type: 'SET_REFERENCE_INPUT', value: handoffRef });
    }
  }, []);

  // Load hospital tracking capabilities without triggering OTP requests automatically
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    fetchBookingConfiguration({ signal: controller.signal })
      .then((cfg) => {
        if (!mounted) return;
        setConfig(cfg);
        const channels = cfg.operationalVerificationChannels ?? [];
        if (channels.length > 0 && channels[0]) {
          dispatch({ type: 'SET_CHANNEL', channel: channels[0] });
        }
      })
      .catch(() => {
        if (mounted && !controller.signal.aborted) {
          setConfigFailed(true);
        }
      })
      .finally(() => {
        if (mounted) setConfigLoading(false);
      });

    return () => {
      mounted = false;
      controller.abort();
      activeAbortRef.current?.abort();
    };
  }, []);

  const replaceActiveController = useCallback((): AbortController => {
    activeAbortRef.current?.abort();
    const next = new AbortController();
    activeAbortRef.current = next;
    return next;
  }, []);

  const authoritativeTodayIst = config?.hospitalCurrentDateIso ?? serverTodayIst;
  const operationalChannels = config?.operationalVerificationChannels ?? [];
  const trackingOperational = Boolean(
    config &&
      config.patientVerificationEnabled &&
      config.patientStatusLookupEnabled &&
      config.requiredPrivacyPolicyVersionTag &&
      operationalChannels.length > 0,
  );

  const handleRequestOtp = useCallback(
    async (normalizedReference: string) => {
      const controller = replaceActiveController();
      dispatch({ type: 'REQUEST_OTP_STARTED' });

      try {
        const res = await requestAppointmentVerification(
          {
            referenceCode: normalizedReference,
            channel: state.selectedChannel,
            locale,
            ...(state.referenceHoneypot ? { _hp: state.referenceHoneypot } : {}),
          },
          { signal: controller.signal, timeoutMs: 12_000 },
        );

        const nowMs = Date.now();
        dispatch({
          type: 'REQUEST_OTP_SUCCEEDED',
          challenge: {
            challengeId: res.challengeId,
            channel: state.selectedChannel,
            expiresAtEpochMs:
              nowMs + (res.expiresInSeconds ?? OTP_SECURITY_POLICY.expirySeconds) * 1000,
            resendAllowedAtEpochMs:
              nowMs +
              (res.resendCooldownSeconds ?? OTP_SECURITY_POLICY.resendCooldownSeconds) * 1000,
            maxAttempts: res.maxAttempts ?? OTP_SECURITY_POLICY.maxVerificationAttempts,
            genericNotice: res.message,
          },
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        const mapped = mapAppointmentTrackingError(err, locale, 'request_otp');
        dispatch({
          type: 'REQUEST_OTP_FAILED',
          title: mapped.title,
          message: mapped.message,
        });
      }
    },
    [state.selectedChannel, state.referenceHoneypot, locale, replaceActiveController],
  );

  const handleConfirmOtp = useCallback(async () => {
    if (!state.challenge) return;
    const controller = replaceActiveController();
    dispatch({ type: 'CONFIRM_OTP_STARTED' });

    try {
      const confirmRes = await confirmAppointmentVerification(
        {
          challengeId: state.challenge.challengeId,
          referenceCode: state.referenceCodeInput,
          otpCode: state.otpCodeInput,
          locale,
        },
        { signal: controller.signal, timeoutMs: 12_000 },
      );

      const statusRes = await fetchVerifiedAppointmentStatus(
        { referenceCode: confirmRes.referenceCode, locale },
        { signal: controller.signal, timeoutMs: 12_000 },
      );

      dispatch({
        type: 'CONFIRM_OTP_SUCCEEDED',
        sessionExpiresAtIso: confirmRes.sessionExpiresAtIso,
        statusData: statusRes,
      });

      window.requestAnimationFrame(() => {
        dashboardTopRef.current?.focus();
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      const mapped = mapAppointmentTrackingError(err, locale, 'confirm_otp');
      dispatch({
        type: 'CONFIRM_OTP_FAILED',
        title: mapped.title,
        message: mapped.message,
      });
    }
  }, [
    state.challenge,
    state.referenceCodeInput,
    state.otpCodeInput,
    locale,
    replaceActiveController,
  ]);

  const handleRefreshStatus = useCallback(async () => {
    if (!state.appointmentStatus) return;
    const controller = replaceActiveController();
    dispatch({ type: 'REFRESH_STATUS_STARTED' });

    try {
      const fresh = await fetchVerifiedAppointmentStatus(
        { referenceCode: state.appointmentStatus.referenceCode, locale },
        { signal: controller.signal, timeoutMs: 12_000 },
      );
      dispatch({ type: 'REFRESH_STATUS_SUCCEEDED', statusData: fresh });
    } catch (err) {
      if (controller.signal.aborted) return;
      const mapped = mapAppointmentTrackingError(err, locale, 'status');
      if (mapped.kind === 'session_expired') {
        dispatch({ type: 'SESSION_EXPIRED' });
      } else {
        dispatch({
          type: 'REFRESH_STATUS_FAILED',
          title: mapped.title,
          message: mapped.message,
        });
      }
    }
  }, [state.appointmentStatus, locale, replaceActiveController]);

  const handleEndSecureSession = useCallback(async () => {
    activeAbortRef.current?.abort();
    dispatch({ type: 'SESSION_TERMINATED' });
    try {
      await terminatePatientSession({ timeoutMs: 6000 });
    } catch {
      // Cookie clearing and frontend state termination remain safe best-effort
    }
  }, []);

  const handleSubmitCancellation = useCallback(async () => {
    if (!state.appointmentStatus) return;
    const controller = replaceActiveController();
    dispatch({ type: 'CANCELLATION_STARTED' });

    try {
      const res = await submitCancellationRequest(
        {
          referenceCode: state.appointmentStatus.referenceCode,
          reasonCategory: state.cancellationReasonCategory,
          locale,
        },
        state.cancellationMutation.idempotencyKey,
        { signal: controller.signal, timeoutMs: 12_000 },
      );
      const fresh = await fetchVerifiedAppointmentStatus(
        { referenceCode: state.appointmentStatus.referenceCode, locale },
        { signal: controller.signal, timeoutMs: 12_000 },
      );
      dispatch({
        type: 'CANCELLATION_SUCCEEDED',
        message: res.message,
        statusData: fresh,
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      const mapped = mapAppointmentTrackingError(err, locale, 'mutation');
      if (mapped.kind === 'session_expired') {
        dispatch({ type: 'SESSION_EXPIRED' });
      } else {
        dispatch({
          type: 'CANCELLATION_FAILED',
          outcome: mapped.kind === 'uncertain' ? 'uncertain' : 'error',
          message: mapped.message,
        });
      }
    }
  }, [
    state.appointmentStatus,
    state.cancellationReasonCategory,
    state.cancellationMutation.idempotencyKey,
    locale,
    replaceActiveController,
  ]);

  const handleSubmitRescheduleRequest = useCallback(async () => {
    if (!state.appointmentStatus || !state.rescheduleAlternativeDate) return;
    const controller = replaceActiveController();
    dispatch({ type: 'RESCHEDULE_STARTED' });

    try {
      const res = await submitRescheduleRequest(
        {
          referenceCode: state.appointmentStatus.referenceCode,
          preferredAlternativeDate: state.rescheduleAlternativeDate,
          preferredAlternativeSession: state.rescheduleAlternativeSession,
          locale,
        },
        state.rescheduleMutation.idempotencyKey,
        { signal: controller.signal, timeoutMs: 12_000 },
      );
      const fresh = await fetchVerifiedAppointmentStatus(
        { referenceCode: state.appointmentStatus.referenceCode, locale },
        { signal: controller.signal, timeoutMs: 12_000 },
      );
      dispatch({
        type: 'RESCHEDULE_SUCCEEDED',
        message: res.message,
        statusData: fresh,
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      const mapped = mapAppointmentTrackingError(err, locale, 'mutation');
      if (mapped.kind === 'session_expired') {
        dispatch({ type: 'SESSION_EXPIRED' });
      } else {
        dispatch({
          type: 'RESCHEDULE_FAILED',
          outcome: mapped.kind === 'uncertain' ? 'uncertain' : 'error',
          message: mapped.message,
        });
      }
    }
  }, [
    state.appointmentStatus,
    state.rescheduleAlternativeDate,
    state.rescheduleAlternativeSession,
    state.rescheduleMutation.idempotencyKey,
    locale,
    replaceActiveController,
  ]);

  const handleRespondProposal = useCallback(
    async (decision: 'accept' | 'decline') => {
      const proposal = state.appointmentStatus?.pendingRescheduleProposal;
      if (!state.appointmentStatus || !proposal) return;

      const controller = replaceActiveController();
      dispatch({ type: 'PROPOSAL_STARTED' });

      try {
        const res = await respondToRescheduleProposal(
          {
            referenceCode: state.appointmentStatus.referenceCode,
            proposalId: proposal.proposalId,
            decision,
            expectedAppointmentVersion: proposal.expectedAppointmentVersion,
            locale,
          },
          state.proposalMutation.idempotencyKey,
          { signal: controller.signal, timeoutMs: 12_000 },
        );
        const fresh = await fetchVerifiedAppointmentStatus(
          { referenceCode: state.appointmentStatus.referenceCode, locale },
          { signal: controller.signal, timeoutMs: 12_000 },
        );
        dispatch({
          type: 'PROPOSAL_SUCCEEDED',
          message: res.message,
          statusData: fresh,
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        const mapped = mapAppointmentTrackingError(err, locale, 'mutation');
        if (mapped.kind === 'session_expired') {
          dispatch({ type: 'SESSION_EXPIRED' });
        } else {
          dispatch({
            type: 'PROPOSAL_FAILED',
            outcome: mapped.kind === 'uncertain' ? 'uncertain' : 'error',
            message: mapped.message,
          });
        }
      }
    },
    [
      state.appointmentStatus,
      state.proposalMutation.idempotencyKey,
      locale,
      replaceActiveController,
    ],
  );

  if (configLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-panel border border-border-hairline bg-clinical-white p-8 text-body text-ink-secondary"
      >
        <Loader2 className="h-5 w-5 animate-spin text-emerald-brand" aria-hidden="true" />
        <span>
          {isTe
            ? 'సురక్షిత అపాయింట్మెంట్ ట్రాకింగ్ సేవను తనిఖీ చేస్తోంది...'
            : 'Checking verification service availability...'}
        </span>
      </div>
    );
  }

  if (configFailed || !trackingOperational || !config) {
    return <TrackingUnavailableState locale={locale} />;
  }

  if (state.stage === 'session_expired') {
    return (
      <div
        role="alert"
        className="space-y-4 rounded-panel border border-gold-brand/50 bg-clinical-white p-6 shadow-editorial sm:p-8"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-gold-ink" aria-hidden="true" />
          <div className="space-y-3">
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              {isTe ? 'సెషన్ ముగిసింది' : 'Secure Verification Session Ended'}
            </h2>
            <p className="max-w-reading text-body text-ink-secondary">
              {APPOINTMENT_TRACKING_COPY.session.expiredMessage[locale]}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="primary"
                size="lg"
                onClick={() => dispatch({ type: 'BACK_TO_REFERENCE_ENTRY' })}
              >
                {APPOINTMENT_TRACKING_COPY.session.reverifyButton[locale]}
              </Button>
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
              >
                <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* Main Column */}
      <div className="space-y-6 lg:col-span-8">
        {state.stage === 'reference_entry' && (
          <ReferenceVerificationForm
            referenceCodeInput={state.referenceCodeInput}
            selectedChannel={state.selectedChannel}
            operationalChannels={operationalChannels}
            honeypot={state.referenceHoneypot}
            requestInProgress={state.requestInProgress}
            errorBanner={state.errorBanner}
            locale={locale}
            onChangeReference={(v) => dispatch({ type: 'SET_REFERENCE_INPUT', value: v })}
            onSelectChannel={(ch) => dispatch({ type: 'SET_CHANNEL', channel: ch })}
            onChangeHoneypot={(v) => dispatch({ type: 'SET_HONEYPOT', value: v })}
            onSubmitRequestOtp={(ref) => {
              void handleRequestOtp(ref);
            }}
          />
        )}

        {state.stage === 'otp_verify' && state.challenge && (
          <OtpVerificationForm
            referenceCode={state.referenceCodeInput}
            challenge={state.challenge}
            otpCodeInput={state.otpCodeInput}
            confirmInProgress={state.confirmInProgress}
            resendInProgress={state.requestInProgress}
            errorBanner={state.errorBanner}
            locale={locale}
            onChangeOtp={(v) => dispatch({ type: 'SET_OTP_INPUT', value: v })}
            onSubmitVerifyOtp={() => {
              void handleConfirmOtp();
            }}
            onResendOtp={() => {
              void handleRequestOtp(state.referenceCodeInput);
            }}
            onBackToReference={() => dispatch({ type: 'BACK_TO_REFERENCE_ENTRY' })}
          />
        )}

        {state.stage === 'authorised_dashboard' && state.appointmentStatus && (
          <div ref={dashboardTopRef} tabIndex={-1} className="space-y-6 focus:outline-none">
            {state.lastActionBanner && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2.5 rounded-editorial border border-emerald-brand/30 bg-sage-brand/50 p-4 text-body-sm font-medium text-navy-brand"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
                <span>{state.lastActionBanner.message}</span>
              </div>
            )}

            <AppointmentStatusHeader
              appointment={state.appointmentStatus}
              statusRefreshing={state.statusRefreshing}
              locale={locale}
              onRefreshStatus={() => {
                void handleRefreshStatus();
              }}
              onEndSecureSession={() => {
                void handleEndSecureSession();
              }}
            />

            <RescheduleProposalPanel
              appointment={state.appointmentStatus}
              proposalMutation={state.proposalMutation}
              locale={locale}
              onRespondProposal={(decision) => {
                void handleRespondProposal(decision);
              }}
            />

            <ConfirmedAppointmentPanel
              appointment={state.appointmentStatus}
              locale={locale}
            />

            <AppointmentSummaryAndPrep
              appointment={state.appointmentStatus}
              locale={locale}
            />

            <AppointmentStatusTimeline
              appointment={state.appointmentStatus}
              locale={locale}
            />

            <AppointmentManagementPanel
              appointment={state.appointmentStatus}
              state={state}
              serverTodayIst={authoritativeTodayIst}
              bookingWindowDays={config.bookingWindowDays}
              locale={locale}
              onSetPanel={(panel) => dispatch({ type: 'SET_MANAGEMENT_PANEL', panel })}
              onChangeCancelReason={(reason) =>
                dispatch({ type: 'SET_CANCELLATION_REASON', reason })
              }
              onSubmitCancellation={() => {
                void handleSubmitCancellation();
              }}
              onSelectRescheduleDate={(iso) =>
                dispatch({ type: 'SET_RESCHEDULE_DATE', isoDate: iso })
              }
              onSelectRescheduleSession={(sess) =>
                dispatch({ type: 'SET_RESCHEDULE_SESSION', session: sess })
              }
              onSubmitRescheduleRequest={() => {
                void handleSubmitRescheduleRequest();
              }}
            />
          </div>
        )}
      </div>

      {/* Supporting Sidebar: How Tracking Works, Reception Help & Privacy */}
      <aside className="space-y-5 lg:col-span-4">
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-5 sm:p-6">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            {APPOINTMENT_TRACKING_COPY.intro.howItWorksHeading[locale]}
          </h2>
          <ol className="mt-3 space-y-2.5 text-body-sm text-ink-secondary">
            {APPOINTMENT_TRACKING_COPY.intro.steps.map((stepCopy, i) => (
              <li key={i}>{stepCopy[locale]}</li>
            ))}
          </ol>
          <div className="mt-4 border-t border-border-hairline pt-3 text-caption text-ink-muted">
            <Link href="/privacy-policy" className="font-semibold text-emerald-brand hover:underline">
              {isTe ? 'గోప్యతా విధానం చదవండి' : 'Review Hospital Privacy Policy'}
            </Link>
          </div>
        </div>

        <div className="rounded-panel border border-emerald-brand/20 bg-sage-brand/45 p-5">
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            {APPOINTMENT_TRACKING_COPY.labels.contactReception[locale]}
          </h3>
          <p className="mt-1.5 text-caption text-ink-secondary">
            {isTe
              ? 'ధృవీకరణ సమస్యలు లేదా అత్యవసరం కాని మార్పుల కోసం దయచేసి ఎలైట్ హాస్పిటల్ రిసెప్షన్‌కు కాల్ చేయండి.'
              : 'Need help locating a reference or updating a visit? Speak with our Tirupati reception desk.'}
          </p>
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
          >
            <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
            <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
          </a>
        </div>

        <div
          role="note"
          className="rounded-panel border border-emergency-red/30 bg-emergency-soft p-4 text-caption text-navy-brand"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="font-semibold text-emergency-red">
                {isTe ? 'వైద్య అత్యవసర సహాయం' : 'Urgent Medical Assistance'}
              </p>
              <p className="text-ink-secondary">
                {APPOINTMENT_TRACKING_COPY.emergency.notice[locale]}
              </p>
              <a
                href="tel:112"
                className="inline-flex min-h-[34px] items-center rounded-editorial bg-emergency-red px-3 py-1 font-semibold text-clinical-white hover:bg-emergency-red/90"
              >
                {isTe ? '112 కు కాల్ చేయండి' : 'Call 112'}
              </a>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
