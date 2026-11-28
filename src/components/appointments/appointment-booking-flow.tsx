'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';
import {
  appointmentBookingReducer,
  createInitialBookingState,
  isAvailabilityBlockingSubmission,
  type BookingStep,
  type InitialUrlPreselection,
} from '@/features/appointments/booking-state';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { mapAppointmentSubmissionError } from '@/features/appointments/booking-error-mapper';
import {
  buildValidatedAppointmentApiPayload,
  validateBookingStep,
} from '@/features/appointments/booking-validation';
import {
  fetchBookingConfiguration,
  fetchConsultants,
  fetchConsultationAvailability,
  fetchSpecialities,
  submitAppointmentRequest,
  type AvailabilityClientResponseDTO,
  type PublicBookingConfigurationDTO,
  type PublicSpecialityClientItem,
} from '@/lib/api/client-contracts';
import type { ConsultantPublicDTO } from '@/types/consultants';
import { AppointmentRequestAcknowledgement } from '@/components/appointments/appointment-acknowledgement';
import { AppointmentReviewStep } from '@/components/appointments/appointment-review-step';
import { AppointmentSummaryPanel } from '@/components/appointments/appointment-summary-panel';
import { BookingErrorSummary } from '@/components/appointments/booking-error-summary';
import { BookingProgressIndicator } from '@/components/appointments/booking-progress-indicator';
import { BookingUnavailableState } from '@/components/appointments/booking-unavailable-state';
import { PatientDetailsStep } from '@/components/appointments/patient-details-step';
import { SpecialitySelectionStep } from '@/components/appointments/speciality-selection-step';
import { VisitPreferenceStep } from '@/components/appointments/visit-preference-step';
import { Button } from '@/components/ui/button';

export interface AppointmentBookingFlowProps {
  readonly serverTodayIst: string;
  readonly initialPreselection?: InitialUrlPreselection;
  readonly initialSpecialities?: ReadonlyArray<PublicSpecialityClientItem>;
}

/**
 * Interactive 4-step patient appointment booking coordinator:
 * - Loads live hospital configuration, specialities, verified consultants, & availability
 * - Manages abort controllers and request sequence counters to prevent stale responses
 * - Focuses step heading on step transitions for screen reader / keyboard clarity
 * - Enforces single-flight submission and idempotency key reuse on ambiguous outcomes
 */
export function AppointmentBookingFlow({
  serverTodayIst,
  initialPreselection,
  initialSpecialities = [],
}: AppointmentBookingFlowProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const [state, dispatch] = useReducer(
    appointmentBookingReducer,
    undefined,
    () =>
      createInitialBookingState({
        defaultLocale: locale,
        preselection: initialPreselection,
        serverTodayIst,
      }),
  );

  const [bookingConfig, setBookingConfig] = useState<PublicBookingConfigurationDTO | null>(
    null,
  );
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const [specialities, setSpecialities] =
    useState<ReadonlyArray<PublicSpecialityClientItem>>(initialSpecialities);
  const [consultants, setConsultants] = useState<ReadonlyArray<ConsultantPublicDTO>>([]);
  const [consultantsLoading, setConsultantsLoading] = useState(false);

  const [availability, setAvailability] = useState<AvailabilityClientResponseDTO | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilityNonce, setAvailabilityNonce] = useState(0);

  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const inFlightSubmitRef = useRef(false);
  const consultantsSeqRef = useRef(0);
  const availabilitySeqRef = useRef(0);

  const authoritativeTodayIst =
    bookingConfig?.hospitalCurrentDateIso ?? serverTodayIst;

  // Load initial booking config & backend specialities
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    async function loadBootstrap() {
      setConfigLoading(true);
      setConfigError(null);
      try {
        const [cfg, apiSpecs] = await Promise.all([
          fetchBookingConfiguration({ signal: controller.signal }),
          fetchSpecialities({ signal: controller.signal }),
        ]);
        if (!mounted) return;
        setBookingConfig(cfg);
        if (apiSpecs.length > 0) {
          setSpecialities(apiSpecs);
        }
      } catch {
        if (!mounted || controller.signal.aborted) return;
        setConfigError(
          isTe
            ? 'ఆసుపత్రి బుకింగ్ కాన్ఫిగరేషన్ లోడ్ చేయలేకపోయాము. దయచేసి రిసెప్షన్‌కు కాల్ చేయండి.'
            : 'Unable to load hospital booking configuration right now. Reception support remains available by telephone.',
        );
      } finally {
        if (mounted) {
          setConfigLoading(false);
        }
      }
    }

    void loadBootstrap();
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [isTe]);

  // Load verified consultants whenever speciality changes (stale-safe)
  useEffect(() => {
    if (!state.specialitySlug) {
      setConsultants([]);
      return;
    }

    const controller = new AbortController();
    const seq = ++consultantsSeqRef.current;
    setConsultantsLoading(true);

    fetchConsultants(
      { speciality: state.specialitySlug, limit: 50, offset: 0 },
      { signal: controller.signal },
    )
      .then((res) => {
        if (seq !== consultantsSeqRef.current) return;
        setConsultants(res.data);
        dispatch({
          type: 'RECONCILE_COMPATIBILITY',
          consultantsForSpeciality: res.data,
          config: bookingConfig,
        });
      })
      .catch(() => {
        if (seq !== consultantsSeqRef.current || controller.signal.aborted) return;
        setConsultants([]);
      })
      .finally(() => {
        if (seq === consultantsSeqRef.current) {
          setConsultantsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [state.specialitySlug, bookingConfig]);

  // Evaluate consultation availability whenever visit preferences settle in Step 2+
  useEffect(() => {
    const activeSpeciality = state.specialitySlug;
    const activeDate = state.preferredDate;
    if (!activeSpeciality || !activeDate) {
      setAvailability(null);
      setAvailabilityError(null);
      return;
    }

    const controller = new AbortController();
    const seq = ++availabilitySeqRef.current;
    const timer = window.setTimeout(() => {
      setAvailabilityLoading(true);
      setAvailabilityError(null);

      fetchConsultationAvailability(
        {
          specialitySlug: activeSpeciality,
          ...(state.requestedConsultantId ? { consultantId: state.requestedConsultantId } : {}),
          preferredDate: activeDate,
          preferredSession: state.preferredSession,
          consultationType: state.consultationType,
        },
        { signal: controller.signal },
      )
        .then((res) => {
          if (seq !== availabilitySeqRef.current) return;
          setAvailability(res);
        })
        .catch(() => {
          if (seq !== availabilitySeqRef.current || controller.signal.aborted) return;
          setAvailabilityError(
            isTe
              ? 'షెడ్యూల్ స్థితిని తనిఖీ చేయలేకపోయాము; మీరు కొనసాగవచ్చు లేదా 077998 10077 కు కాల్ చేయవచ్చు.'
              : 'Could not verify availability snapshot; you may continue or call 077998 10077 for help.',
          );
        })
        .finally(() => {
          if (seq === availabilitySeqRef.current) {
            setAvailabilityLoading(false);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    state.specialitySlug,
    state.requestedConsultantId,
    state.preferredDate,
    state.preferredSession,
    state.consultationType,
    availabilityNonce,
    isTe,
  ]);

  const selectedConsultant = useMemo(
    () => consultants.find((c) => c.id === state.requestedConsultantId) ?? null,
    [consultants, state.requestedConsultantId],
  );

  const focusStepHeading = useCallback(() => {
    window.requestAnimationFrame(() => {
      stepHeadingRef.current?.focus();
    });
  }, []);

  const handleGoToStep = useCallback(
    (step: BookingStep) => {
      dispatch({ type: 'GO_TO_STEP', step });
      focusStepHeading();
    },
    [focusStepHeading],
  );

  const handleNextStep = useCallback(() => {
    const check = validateBookingStep({
      step: state.currentStep,
      state,
      config: bookingConfig,
      serverTodayIst: authoritativeTodayIst,
      locale,
    });

    if (!check.valid) {
      dispatch({ type: 'SET_VALIDATION_ERRORS', errors: check.errors });
      return;
    }

    if (state.currentStep === 2 && isAvailabilityBlockingSubmission(availability)) {
      dispatch({
        type: 'SET_VALIDATION_ERRORS',
        errors: [
          {
            field: 'preferredDate',
            targetStep: 2,
            message: isTe
              ? 'ఎంచుకున్న తేదీ లేదా సమయం అభ్యర్థనకు అందుబాటులో లేదు. దయచేసి వేరే తేదీ లేదా సమయాన్ని ఎంచుకోండి.'
              : 'Selected consultation date/session cannot accept online requests right now. Please choose another option.',
          },
        ],
      });
      return;
    }

    const nextStep = Math.min(4, state.currentStep + 1) as BookingStep;
    dispatch({
      type: 'COMPLETE_STEP_AND_ADVANCE',
      fromStep: state.currentStep,
      toStep: nextStep,
    });
    focusStepHeading();
  }, [
    state,
    bookingConfig,
    authoritativeTodayIst,
    locale,
    availability,
    isTe,
    focusStepHeading,
  ]);

  const handleFinalSubmit = useCallback(async () => {
    if (inFlightSubmitRef.current || !bookingConfig) {
      return;
    }

    const step4Check = validateBookingStep({
      step: 4,
      state,
      config: bookingConfig,
      serverTodayIst: authoritativeTodayIst,
      locale,
    });
    if (!step4Check.valid) {
      dispatch({ type: 'SET_VALIDATION_ERRORS', errors: step4Check.errors });
      return;
    }

    const built = buildValidatedAppointmentApiPayload(state, bookingConfig);
    if (!built.ok) {
      dispatch({
        type: 'SET_VALIDATION_ERRORS',
        errors: built.errors,
        targetStep: built.errors[0]?.targetStep ?? 4,
      });
      return;
    }

    inFlightSubmitRef.current = true;
    dispatch({ type: 'SUBMISSION_STARTED' });

    try {
      const receipt = await submitAppointmentRequest(
        built.payload,
        state.idempotencyKey,
        { timeoutMs: 12_000 },
      );
      dispatch({ type: 'SUBMISSION_SUCCEEDED', receipt });
    } catch (err) {
      const mapped = mapAppointmentSubmissionError(err, locale);
      if (mapped.outcome === 'uncertain') {
        dispatch({
          type: 'SUBMISSION_UNCERTAIN',
          title: mapped.title,
          message: mapped.message,
        });
      } else {
        dispatch({
          type: 'SUBMISSION_FAILED',
          title: mapped.title,
          message: mapped.message,
          fieldErrors: mapped.fieldErrors,
          navigateToStep: mapped.navigateToStep,
        });
      }
    } finally {
      inFlightSubmitRef.current = false;
    }
  }, [bookingConfig, state, authoritativeTodayIst, locale]);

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
            ? 'అపాయింట్మెంట్ బుకింగ్ సమాచారం లోడ్ అవుతోంది...'
            : 'Loading Elite Hospital booking configuration...'}
        </span>
      </div>
    );
  }

  if (configError || !bookingConfig) {
    return <BookingUnavailableState locale={locale} reason="booking_disabled" />;
  }

  if (!bookingConfig.appointmentRequestsEnabled) {
    return <BookingUnavailableState locale={locale} reason="booking_disabled" />;
  }

  if (!bookingConfig.requiredPrivacyPolicyVersionTag) {
    return <BookingUnavailableState locale={locale} reason="privacy_unapproved" />;
  }

  // Genuine successful request acknowledgement (replaces form, sensitive PII cleared)
  if (state.submissionOutcome === 'succeeded' && state.confirmedRequestReceipt) {
    return (
      <AppointmentRequestAcknowledgement
        appointment={state.confirmedRequestReceipt.appointment}
        serverAcknowledgement={state.confirmedRequestReceipt.acknowledgement}
        specialities={specialities}
        bookingConfig={bookingConfig}
        locale={locale}
        onSubmitAnother={() =>
          dispatch({
            type: 'START_NEW_REQUEST',
            defaultLocale: locale,
            serverTodayIst: authoritativeTodayIst,
          })
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <BookingProgressIndicator
        currentStep={state.currentStep}
        completedSteps={state.completedSteps}
        locale={locale}
        isLocked={state.submissionOutcome === 'submitting'}
        onSelectStep={handleGoToStep}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Primary Booking Workspace */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-8">
            <h2
              ref={stepHeadingRef}
              tabIndex={-1}
              className="mb-6 border-b border-border-hairline pb-4 font-heading text-title-md font-semibold text-navy-brand focus:outline-none"
            >
              {APPOINTMENT_BOOKING_COPY.steps[state.currentStep].fullLabel[locale]}
            </h2>

            {(state.fieldErrors.length > 0 || state.submissionErrorMessage) &&
              state.submissionOutcome !== 'uncertain' && (
                <div className="mb-6">
                  <BookingErrorSummary
                    errors={state.fieldErrors}
                    title={state.submissionErrorTitle}
                    description={state.submissionErrorMessage}
                    locale={locale}
                    onNavigateToStep={handleGoToStep}
                  />
                </div>
              )}

            {state.currentStep === 1 && (
              <SpecialitySelectionStep
                specialities={specialities}
                selectedSpecialitySlug={state.specialitySlug}
                consultants={consultants}
                consultantsLoading={consultantsLoading}
                selectedConsultantId={state.requestedConsultantId}
                consultationType={state.consultationType}
                bookingConfig={bookingConfig}
                locale={locale}
                onSelectSpeciality={(slug) =>
                  dispatch({ type: 'SELECT_SPECIALITY', specialitySlug: slug })
                }
                onSelectConsultant={(doc) =>
                  dispatch({
                    type: 'SELECT_CONSULTANT',
                    consultant: doc,
                    config: bookingConfig,
                  })
                }
                onSelectConsultationType={(type) =>
                  dispatch({ type: 'SELECT_CONSULTATION_TYPE', consultationType: type })
                }
              />
            )}

            {state.currentStep === 2 && (
              <VisitPreferenceStep
                preferredDate={state.preferredDate}
                preferredSession={state.preferredSession}
                serverTodayIst={authoritativeTodayIst}
                bookingWindowDays={bookingConfig.bookingWindowDays}
                availability={availability}
                availabilityLoading={availabilityLoading}
                availabilityError={availabilityError}
                dateError={
                  state.fieldErrors.find((e) => e.field === 'preferredDate')?.message
                }
                locale={locale}
                onSelectDate={(iso) =>
                  dispatch({ type: 'SELECT_PREFERRED_DATE', preferredDate: iso })
                }
                onSelectSession={(sess) =>
                  dispatch({ type: 'SELECT_PREFERRED_SESSION', preferredSession: sess })
                }
                onRetryAvailability={() => setAvailabilityNonce((n) => n + 1)}
              />
            )}

            {state.currentStep === 3 && (
              <PatientDetailsStep
                patientDetails={state.patientDetails}
                communicationPreferences={state.communicationPreferences}
                honeypot={state.honeypot}
                bookingConfig={bookingConfig}
                fieldErrors={state.fieldErrors}
                locale={locale}
                onUpdatePatientDetails={(patch) =>
                  dispatch({ type: 'UPDATE_PATIENT_DETAILS', patch })
                }
                onUpdateCommPreferences={(patch) =>
                  dispatch({ type: 'UPDATE_COMM_PREFERENCES', patch })
                }
                onChangeHoneypot={(value) =>
                  dispatch({ type: 'SET_HONEYPOT', value })
                }
              />
            )}

            {state.currentStep === 4 && (
              <AppointmentReviewStep
                state={state}
                specialities={specialities}
                selectedConsultant={selectedConsultant}
                bookingConfig={bookingConfig}
                locale={locale}
                onEditStep={handleGoToStep}
                onTogglePrivacyAcknowledged={(ack) =>
                  dispatch({ type: 'SET_PRIVACY_ACKNOWLEDGED', acknowledged: ack })
                }
                onSubmitRequest={() => {
                  void handleFinalSubmit();
                }}
                onBackToDetails={() => handleGoToStep(3)}
              />
            )}

            {/* Step 1..3 Bottom Navigation Controls */}
            {state.currentStep < 4 && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-6">
                {state.currentStep > 1 ? (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => handleGoToStep((state.currentStep - 1) as BookingStep)}
                    leftIcon={<ArrowLeft className="h-4 w-4" />}
                  >
                    {isTe ? 'వెనుకకు వెళ్లండి' : 'Previous Step'}
                  </Button>
                ) : (
                  <span />
                )}

                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleNextStep}
                  rightIcon={<ArrowRight className="h-4 w-4 text-gold-brand" />}
                >
                  {isTe
                    ? `కొనసాగండి: ${APPOINTMENT_BOOKING_COPY.steps[(state.currentStep + 1) as BookingStep].shortTitle.te}`
                    : `Continue to ${APPOINTMENT_BOOKING_COPY.steps[(state.currentStep + 1) as BookingStep].shortTitle.en}`}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Contextual Summary & Assistance Panel */}
        <div className="lg:col-span-4">
          <AppointmentSummaryPanel
            state={state}
            specialities={specialities}
            selectedConsultant={selectedConsultant}
            locale={locale}
          />
        </div>
      </div>
    </div>
  );
}
