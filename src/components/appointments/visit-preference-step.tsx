'use client';

import { AlertCircle, CheckCircle2, Clock, Info, RefreshCw } from 'lucide-react';
import type {
  AvailabilityEvaluationState,
  ConsultationSessionPreference,
} from '@/domain/appointments/types';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import type { AvailabilityClientResponseDTO } from '@/lib/api/client-contracts';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';
import { AppointmentDateSelector } from '@/components/appointments/appointment-date-selector';
import { Button } from '@/components/ui/button';

export interface VisitPreferenceStepProps {
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly serverTodayIst: string;
  readonly bookingWindowDays: number;
  readonly availability: AvailabilityClientResponseDTO | null;
  readonly availabilityLoading: boolean;
  readonly availabilityError: string | null;
  readonly dateError?: string;
  readonly locale: Locale;
  readonly onSelectDate: (isoDate: string) => void;
  readonly onSelectSession: (session: ConsultationSessionPreference) => void;
  readonly onRetryAvailability: () => void;
}

const SESSION_ORDER: ReadonlyArray<ConsultationSessionPreference> = [
  'MORNING',
  'EVENING',
  'ANY_APPROVED_SESSION',
];

function getAvailabilityBadgeTone(
  state: AvailabilityEvaluationState,
): 'ok' | 'pending' | 'blocked' {
  switch (state) {
    case 'APPROVED_SESSION_AVAILABLE':
      return 'ok';
    case 'CONFIRMATION_REQUIRED':
    case 'SCHEDULE_UNKNOWN':
      return 'pending';
    default:
      return 'blocked';
  }
}

/**
 * Step 02 — Choose Your Visit:
 * - Asia/Kolkata date calendar + synchronized picker bounded by server configuration
 * - General OPD session selector without fictional exact time slots
 * - Live backend availability feedback with stale-response protection & non-reservation notice
 */
export function VisitPreferenceStep({
  preferredDate,
  preferredSession,
  serverTodayIst,
  bookingWindowDays,
  availability,
  availabilityLoading,
  availabilityError,
  dateError,
  locale,
  onSelectDate,
  onSelectSession,
  onRetryAvailability,
}: VisitPreferenceStepProps) {
  const isTe = locale === 'te';

  return (
    <div className="space-y-8">
      <AppointmentDateSelector
        selectedDate={preferredDate}
        serverTodayIst={serverTodayIst}
        bookingWindowDays={bookingWindowDays}
        locale={locale}
        errorMessage={dateError}
        onSelectDate={onSelectDate}
      />

      {/* Consultation Session Preference */}
      <fieldset className="space-y-4 border-t border-border-hairline pt-7">
        <div className="space-y-1">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-gold-ink">
            {APPOINTMENT_BOOKING_COPY.step2.generalOpdBadge[locale]}
          </p>
          <legend className="font-heading text-title-sm font-semibold text-navy-brand">
            {APPOINTMENT_BOOKING_COPY.step2.sessionHeading[locale]}
          </legend>
          <p className="text-body-sm text-ink-secondary">
            {APPOINTMENT_BOOKING_COPY.step2.sessionHelper[locale]}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SESSION_ORDER.map((sessionKey) => {
            const copy = APPOINTMENT_BOOKING_COPY.step2.sessions[sessionKey];
            const isSelected = preferredSession === sessionKey;
            const inputId = `session-radio-${sessionKey}`;

            return (
              <label
                key={sessionKey}
                htmlFor={inputId}
                className={cn(
                  'flex cursor-pointer flex-col justify-between gap-2 rounded-panel border p-4 transition-colors focus-within:ring-2 focus-within:ring-emerald-brand',
                  isSelected
                    ? 'border-emerald-brand bg-sage-brand/45'
                    : 'border-border-hairline bg-clinical-white hover:border-emerald-brand/50',
                )}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="booking-session"
                  value={sessionKey}
                  checked={isSelected}
                  onChange={() => onSelectSession(sessionKey)}
                  className="sr-only"
                />

                <div className="flex items-start justify-between gap-2">
                  <span className="font-heading text-body font-semibold text-navy-brand">
                    {copy.label[locale]}
                  </span>
                  {isSelected && (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <span className="flex items-center gap-1.5 text-caption font-medium text-ink-secondary">
                  <Clock className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
                  <span>{copy.timing[locale]}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Live Backend Consultation Availability Notice */}
      {preferredDate && (
        <section
          aria-labelledby="availability-status-heading"
          aria-live="polite"
          className="space-y-3 border-t border-border-hairline pt-7"
        >
          <h3
            id="availability-status-heading"
            className="font-heading text-body font-semibold text-navy-brand"
          >
            {APPOINTMENT_BOOKING_COPY.step2.availabilityHeading[locale]}
          </h3>

          {availabilityLoading ? (
            <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-5 text-body-sm text-ink-secondary">
              {isTe
                ? 'ఎంచుకున్న తేదీ మరియు సమయం కోసం ఆసుపత్రి షెడ్యూల్ స్థితిని తనిఖీ చేస్తోంది...'
                : 'Checking approved hospital schedule and closure information...'}
            </div>
          ) : availabilityError ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-panel border border-gold-brand/40 bg-gold-brand/10 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
                <div>
                  <p className="text-body-sm font-semibold text-navy-brand">
                    {isTe
                      ? 'ప్రస్తుతం ఆటోమేటిక్ షెడ్యూల్ తనిఖీ అందుబాటులో లేదు'
                      : 'Unable to verify live availability snapshot'}
                  </p>
                  <p className="mt-0.5 text-caption text-ink-secondary">{availabilityError}</p>
                </div>
              </div>

              <Button
                variant="outline"
                size="md"
                onClick={onRetryAvailability}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                {isTe ? 'మళ్లీ ప్రయత్నించండి' : 'Retry check'}
              </Button>
            </div>
          ) : availability ? (
            (() => {
              const tone = getAvailabilityBadgeTone(availability.state);
              const stateCopy = APPOINTMENT_BOOKING_COPY.step2.availabilityStates[availability.state];

              return (
                <div
                  className={cn(
                    'rounded-panel border p-5',
                    tone === 'ok'
                      ? 'border-emerald-brand/35 bg-sage-brand/50'
                      : tone === 'pending'
                        ? 'border-gold-brand/45 bg-gold-brand/10'
                        : 'border-emergency-red/35 bg-emergency-soft',
                  )}
                >
                  <div className="flex items-start gap-3">
                    {tone === 'ok' ? (
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                        aria-hidden="true"
                      />
                    ) : tone === 'pending' ? (
                      <Clock
                        className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red"
                        aria-hidden="true"
                      />
                    )}

                    <div className="space-y-1.5">
                      <p className="font-heading text-body-sm font-semibold text-navy-brand">
                        {stateCopy.title[locale]}
                      </p>
                      <p className="text-body-sm text-ink-secondary">{stateCopy.body[locale]}</p>

                      {availability.matchedScheduleWindow && (
                        <p className="text-caption font-semibold text-emerald-brand">
                          {isTe
                            ? `ఆమోదించబడిన సమయ విభాగం: ${availability.matchedScheduleWindow.startTime24} – ${availability.matchedScheduleWindow.endTime24} IST`
                            : `Approved consultant window: ${availability.matchedScheduleWindow.startTime24} – ${availability.matchedScheduleWindow.endTime24} IST (exact appointment time assigned upon confirmation)`}
                        </p>
                      )}

                      <p className="pt-1 text-caption text-ink-muted">
                        {APPOINTMENT_BOOKING_COPY.step2.availabilityDisclaimer[locale]}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : null}
        </section>
      )}
    </div>
  );
}
