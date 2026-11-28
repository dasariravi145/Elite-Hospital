'use client';

import type { FormEvent } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type { ConsultationSessionPreference } from '@/domain/appointments/types';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type {
  AppointmentTrackingState,
} from '@/features/appointments/tracking-state';
import {
  addCalendarDaysIso,
  isBookingDateWithinHospitalWindow,
} from '@/features/appointments/booking-validation';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';
import { cn } from '@/lib/cn';
import { getHospitalWeekday } from '@/lib/date-time/hospital-time';
import { formatHospitalDate } from '@/lib/formatting';
import type { Locale } from '@/types/i18n';
import { AppointmentDateSelector } from '@/components/appointments/appointment-date-selector';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export interface AppointmentManagementPanelProps {
  readonly appointment: PatientAppointmentStatusDTO;
  readonly state: AppointmentTrackingState;
  readonly serverTodayIst: string;
  readonly bookingWindowDays: number;
  readonly locale: Locale;
  readonly onSetPanel: (panel: 'none' | 'cancel' | 'reschedule') => void;
  readonly onChangeCancelReason: (
    reason: AppointmentTrackingState['cancellationReasonCategory'],
  ) => void;
  readonly onSubmitCancellation: () => void;
  readonly onSelectRescheduleDate: (isoDate: string) => void;
  readonly onSelectRescheduleSession: (session: ConsultationSessionPreference) => void;
  readonly onSubmitRescheduleRequest: () => void;
}

const CANCELLATION_REASON_OPTIONS: ReadonlyArray<{
  readonly value: AppointmentTrackingState['cancellationReasonCategory'];
  readonly en: string;
  readonly te: string;
}> = [
  { value: 'schedule_conflict', en: 'Personal schedule conflict', te: 'వ్యక్తిగత సమయ మార్పు' },
  { value: 'visiting_other_day', en: 'Planning to visit another day', te: 'మరో రోజు సందర్శించాలనుకుంటున్నాను' },
  { value: 'no_longer_needed', en: 'Consultation no longer needed', te: 'ప్రస్తుతం సంప్రదింపు అవసరం లేదు' },
  { value: 'other', en: 'Other non-medical reason', te: 'ఇతర కారణం' },
];

const SESSION_PREF_OPTIONS: ReadonlyArray<ConsultationSessionPreference> = [
  'MORNING',
  'EVENING',
  'ANY_APPROVED_SESSION',
];

/**
 * Displays backend-driven change request status history and permitted cancellation /
 * rescheduling self-service workflows. Reuses Prompt 12 `AppointmentDateSelector`.
 */
export function AppointmentManagementPanel({
  appointment,
  state,
  serverTodayIst,
  bookingWindowDays,
  locale,
  onSetPanel,
  onChangeCancelReason,
  onSubmitCancellation,
  onSelectRescheduleDate,
  onSelectRescheduleSession,
  onSubmitRescheduleRequest,
}: AppointmentManagementPanelProps) {
  const isTe = locale === 'te';
  const { managementEligibility } = appointment;

  const isRescheduleDateInvalid =
    Boolean(state.rescheduleAlternativeDate) &&
    (!isBookingDateWithinHospitalWindow(
      state.rescheduleAlternativeDate,
      serverTodayIst,
      bookingWindowDays,
    ) ||
      getHospitalWeekday(state.rescheduleAlternativeDate) === 7);

  const handleRescheduleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!state.rescheduleAlternativeDate || isRescheduleDateInvalid) {
      return;
    }
    onSubmitRescheduleRequest();
  };

  return (
    <div className="space-y-6">
      {/* Recent / Pending Change Requests History */}
      {appointment.changeRequests.length > 0 && (
        <section
          aria-labelledby="change-requests-heading"
          className="rounded-panel border border-border-hairline bg-clinical-white p-5 sm:p-6"
        >
          <h3
            id="change-requests-heading"
            className="font-heading text-body font-semibold text-navy-brand"
          >
            {isTe ? 'మీరు పంపిన మార్పు అభ్యర్థనలు' : 'Submitted Change Requests'}
          </h3>

          <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
            {appointment.changeRequests.map((req) => (
              <li key={req.requestId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold text-navy-brand">
                    {req.requestType === 'CANCELLATION_REQUEST'
                      ? isTe
                        ? 'రద్దు అభ్యర్థన'
                        : 'Cancellation Request'
                      : isTe
                        ? 'సమయ మార్పు అభ్యర్థన'
                        : 'Rescheduling Request'}
                  </p>
                  {req.requestedAlternativeDate && (
                    <p className="text-caption text-ink-secondary">
                      {isTe ? 'కోరిన ప్రత్యామ్నాయ తేదీ' : 'Requested date'}:{' '}
                      {formatHospitalDate(req.requestedAlternativeDate, locale)} (
                      {req.requestedAlternativeSession ?? 'MORNING'})
                    </p>
                  )}
                </div>

                <span className="inline-flex items-center rounded-full border border-border-hairline bg-ivory-elevated px-3 py-0.5 text-caption font-semibold text-navy-brand">
                  {req.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Action Buttons Driven Strictly by Server Eligibility */}
      {(managementEligibility.canRequestCancellation ||
        managementEligibility.canRequestReschedule) && (
        <section
          aria-labelledby="appointment-actions-heading"
          className="space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3
              id="appointment-actions-heading"
              className="font-heading text-title-sm font-semibold text-navy-brand"
            >
              {isTe ? 'అపాయింట్మెంట్ మార్పు ఎంపికలు' : 'Manage Your Request'}
            </h3>

            <div className="flex flex-wrap items-center gap-3">
              {managementEligibility.canRequestReschedule && (
                <Button
                  variant={state.activeManagementPanel === 'reschedule' ? 'secondary' : 'outline'}
                  size="md"
                  onClick={() =>
                    onSetPanel(
                      state.activeManagementPanel === 'reschedule' ? 'none' : 'reschedule',
                    )
                  }
                  leftIcon={<Calendar className="h-4 w-4 text-emerald-brand" />}
                >
                  {APPOINTMENT_TRACKING_COPY.labels.requestRescheduling[locale]}
                </Button>
              )}

              {managementEligibility.canRequestCancellation && (
                <Button
                  variant={state.activeManagementPanel === 'cancel' ? 'secondary' : 'outline'}
                  size="md"
                  onClick={() =>
                    onSetPanel(
                      state.activeManagementPanel === 'cancel' ? 'none' : 'cancel',
                    )
                  }
                  leftIcon={<XCircle className="h-4 w-4 text-emergency-red" />}
                >
                  {APPOINTMENT_TRACKING_COPY.labels.cancelAppointment[locale]}
                </Button>
              )}
            </div>
          </div>

          {/* Cancellation Dialog / Confirmation Card */}
          {state.activeManagementPanel === 'cancel' &&
            managementEligibility.canRequestCancellation && (
              <div
                role="region"
                aria-labelledby="cancel-dialog-heading"
                className="space-y-4 rounded-panel border border-emergency-red/30 bg-emergency-soft/45 p-5"
              >
                <h4
                  id="cancel-dialog-heading"
                  className="font-heading text-body font-semibold text-navy-brand"
                >
                  {APPOINTMENT_TRACKING_COPY.cancellation.heading[locale]}
                </h4>

                <p className="text-body-sm text-ink-secondary">
                  {managementEligibility.cancellationEffect === 'immediate'
                    ? isTe
                      ? 'మీ అభ్యర్థన నిర్ధారించబడని దశలో ఉంది కాబట్టి తక్షణమే రద్దు చేయబడుతుంది.'
                      : 'Self-service cancellation is enabled for unconfirmed requests in this stage.'
                    : APPOINTMENT_TRACKING_COPY.cancellation.notice[locale]}
                </p>

                <FormField
                  id="cancel-reason-select"
                  label={isTe ? 'సాధారణ కారణం (ఐచ్ఛిక వర్గం)' : 'Cancellation Category'}
                >
                  {(props) => (
                    <Select
                      {...props}
                      value={state.cancellationReasonCategory}
                      disabled={state.cancellationMutation.outcome === 'submitting'}
                      onChange={(e) =>
                        onChangeCancelReason(
                          e.target.value as AppointmentTrackingState['cancellationReasonCategory'],
                        )
                      }
                      options={CANCELLATION_REASON_OPTIONS.map((opt) => ({
                        value: opt.value,
                        label: opt[locale],
                      }))}
                    />
                  )}
                </FormField>

                {(state.cancellationMutation.outcome === 'error' ||
                  state.cancellationMutation.outcome === 'uncertain') &&
                  state.cancellationMutation.message && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-editorial border border-emergency-red/35 bg-clinical-white p-3 text-body-sm text-navy-brand"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
                      <div className="space-y-2">
                        <p>{state.cancellationMutation.message}</p>
                        {state.cancellationMutation.outcome === 'uncertain' && (
                          <Button
                            variant="outline"
                            size="md"
                            onClick={onSubmitCancellation}
                            leftIcon={<RefreshCw className="h-4 w-4" />}
                          >
                            {isTe ? 'మళ్లీ ప్రయత్నించండి' : 'Retry Cancellation Safely'}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    variant="emergency"
                    size="md"
                    isLoading={state.cancellationMutation.outcome === 'submitting'}
                    disabled={state.cancellationMutation.outcome === 'submitting'}
                    onClick={onSubmitCancellation}
                  >
                    {APPOINTMENT_TRACKING_COPY.cancellation.submitButton[locale]}
                  </Button>

                  <Button
                    variant="outline"
                    size="md"
                    disabled={state.cancellationMutation.outcome === 'submitting'}
                    onClick={() => onSetPanel('none')}
                  >
                    {APPOINTMENT_TRACKING_COPY.cancellation.keepButton[locale]}
                  </Button>
                </div>
              </div>
            )}

          {/* Rescheduling Request Form Reusing Prompt 12 Asia/Kolkata Calendar */}
          {state.activeManagementPanel === 'reschedule' &&
            managementEligibility.canRequestReschedule && (
              <form
                onSubmit={handleRescheduleSubmit}
                noValidate
                className="space-y-5 rounded-panel border border-border-hairline bg-ivory-elevated p-5"
              >
                <div className="space-y-1.5">
                  <h4 className="font-heading text-body font-semibold text-navy-brand">
                    {APPOINTMENT_TRACKING_COPY.reschedule.heading[locale]}
                  </h4>
                  <p className="text-body-sm text-ink-secondary">
                    {APPOINTMENT_TRACKING_COPY.reschedule.unchangedNotice[locale]}
                  </p>
                </div>

                <AppointmentDateSelector
                  selectedDate={state.rescheduleAlternativeDate}
                  serverTodayIst={serverTodayIst}
                  bookingWindowDays={bookingWindowDays}
                  locale={locale}
                  errorMessage={
                    isRescheduleDateInvalid
                      ? isTe
                        ? `రాబోయే ${bookingWindowDays} రోజులలోపు సోమ–శని తేదీని ఎంచుకోండి (గరిష్టం ${addCalendarDaysIso(serverTodayIst, bookingWindowDays)}).`
                        : 'Select a valid Monday–Saturday consultation date within the booking window.'
                      : undefined
                  }
                  onSelectDate={onSelectRescheduleDate}
                />

                <fieldset className="space-y-3 border-t border-border-hairline pt-4">
                  <legend className="font-heading text-body-sm font-semibold text-navy-brand">
                    {APPOINTMENT_BOOKING_COPY.step2.sessionHeading[locale]}
                  </legend>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {SESSION_PREF_OPTIONS.map((sess) => {
                      const copy = APPOINTMENT_BOOKING_COPY.step2.sessions[sess];
                      const selected = state.rescheduleAlternativeSession === sess;
                      const id = `resched-sess-${sess}`;
                      return (
                        <label
                          key={sess}
                          htmlFor={id}
                          className={cn(
                            'flex cursor-pointer flex-col gap-1 rounded-editorial border p-3.5 text-body-sm transition-colors',
                            selected
                              ? 'border-emerald-brand bg-sage-brand/45'
                              : 'border-border-hairline bg-clinical-white hover:border-emerald-brand/50',
                          )}
                        >
                          <input
                            id={id}
                            type="radio"
                            name="reschedule-session"
                            value={sess}
                            checked={selected}
                            onChange={() => onSelectRescheduleSession(sess)}
                            className="sr-only"
                          />
                          <span className="flex items-center justify-between font-semibold text-navy-brand">
                            <span>{copy.label[locale]}</span>
                            {selected && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                            )}
                          </span>
                          <span className="flex items-center gap-1 text-caption text-ink-muted">
                            <Clock className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
                            <span>{copy.timing[locale]}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                {(state.rescheduleMutation.outcome === 'error' ||
                  state.rescheduleMutation.outcome === 'uncertain') &&
                  state.rescheduleMutation.message && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-editorial border border-emergency-red/35 bg-clinical-white p-3 text-body-sm text-navy-brand"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
                      <div className="space-y-2">
                        <p>{state.rescheduleMutation.message}</p>
                        {state.rescheduleMutation.outcome === 'uncertain' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="md"
                            onClick={onSubmitRescheduleRequest}
                            leftIcon={<RefreshCw className="h-4 w-4" />}
                          >
                            {isTe ? 'మళ్లీ ప్రయత్నించండి' : 'Retry Safely'}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={state.rescheduleMutation.outcome === 'submitting'}
                    disabled={
                      state.rescheduleMutation.outcome === 'submitting' ||
                      !state.rescheduleAlternativeDate ||
                      isRescheduleDateInvalid
                    }
                  >
                    {APPOINTMENT_TRACKING_COPY.reschedule.submitButton[locale]}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={state.rescheduleMutation.outcome === 'submitting'}
                    onClick={() => onSetPanel('none')}
                  >
                    {APPOINTMENT_TRACKING_COPY.cancellation.keepButton[locale]}
                  </Button>
                </div>
              </form>
            )}
        </section>
      )}
    </div>
  );
}
