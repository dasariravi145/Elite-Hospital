'use client';

import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Edit3, Loader2, Phone, RefreshCw } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import type {
  AppointmentBookingState,
  BookingStep,
} from '@/features/appointments/booking-state';
import type {
  PublicBookingConfigurationDTO,
  PublicSpecialityClientItem,
} from '@/lib/api/client-contracts';
import { formatHospitalDate, formatIndianPhoneDisplay } from '@/lib/formatting';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface AppointmentReviewStepProps {
  readonly state: AppointmentBookingState;
  readonly specialities: ReadonlyArray<PublicSpecialityClientItem>;
  readonly selectedConsultant: ConsultantPublicDTO | null;
  readonly bookingConfig: PublicBookingConfigurationDTO;
  readonly locale: Locale;
  readonly onEditStep: (step: BookingStep) => void;
  readonly onTogglePrivacyAcknowledged: (checked: boolean) => void;
  readonly onSubmitRequest: () => void;
  readonly onBackToDetails: () => void;
}

/**
 * Step 04 — Review & Submit:
 * - Shows non-binding request summary with clean section edit navigation
 * - Version-aware privacy policy acknowledgement linked to `/privacy-policy`
 * - Honest submission state, duplicate-press guard, and uncertain-outcome retry
 */
export function AppointmentReviewStep({
  state,
  specialities,
  selectedConsultant,
  bookingConfig,
  locale,
  onEditStep,
  onTogglePrivacyAcknowledged,
  onSubmitRequest,
  onBackToDetails,
}: AppointmentReviewStepProps) {
  const isTe = locale === 'te';
  const isSubmitting = state.submissionOutcome === 'submitting';
  const isUncertain = state.submissionOutcome === 'uncertain';
  const matchedSpec = specialities.find((s) => s.slug === state.specialitySlug);
  const specLabel = matchedSpec
    ? isTe
      ? matchedSpec.nameTe
      : matchedSpec.nameEn
    : state.specialitySlug ?? '—';

  const privacyError = state.fieldErrors.find(
    (err) => err.field === 'privacyAcknowledged' || err.field === 'privacyPolicyVersionTag',
  )?.message;

  const activeChannels: string[] = [];
  if (state.communicationPreferences.allowPhoneCalls) {
    activeChannels.push(isTe ? 'ఫోన్ కాల్' : 'Telephone');
  }
  if (state.communicationPreferences.allowSms) activeChannels.push('SMS');
  if (state.communicationPreferences.allowEmail) activeChannels.push('Email');
  if (state.communicationPreferences.allowWhatsappTransactional) activeChannels.push('WhatsApp');

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
          {APPOINTMENT_BOOKING_COPY.step4.heading[locale]}
        </h3>

        <div
          role="note"
          className="rounded-editorial border border-gold-brand/40 bg-gold-brand/10 p-4 text-body-sm font-medium text-navy-brand"
        >
          {APPOINTMENT_BOOKING_COPY.step4.notice[locale]}
        </div>
      </div>

      {/* Review Sections */}
      <div className="divide-y divide-border-hairline rounded-panel border border-border-hairline bg-ivory-elevated">
        {/* Care Selection */}
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <dl className="space-y-2 text-body-sm">
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {isTe ? 'వైద్య విభాగం' : 'Medical Speciality'}
              </dt>
              <dd className="font-semibold text-navy-brand">{specLabel}</dd>
            </div>
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {isTe ? 'వైద్యుల ఎంపిక' : 'Consultant Preference'}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {selectedConsultant
                  ? selectedConsultant.displayName
                  : APPOINTMENT_BOOKING_COPY.step1.noPreferenceTitle[locale]}
              </dd>
            </div>
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {APPOINTMENT_BOOKING_COPY.step1.consultationTypeHeading[locale]}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {APPOINTMENT_BOOKING_COPY.step1.consultationTypes[state.consultationType].label[locale]}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onEditStep(1)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-editorial border border-border-hairline bg-clinical-white px-3.5 py-1.5 text-caption font-semibold text-emerald-brand hover:border-emerald-brand disabled:opacity-50"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTe ? 'మార్చండి' : 'Edit'}</span>
          </button>
        </div>

        {/* Visit Timing Preference */}
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <dl className="space-y-2 text-body-sm">
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {isTe ? 'మీకు అనుకూలమైన తేదీ (IST)' : 'Preferred Consultation Date (IST)'}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {state.preferredDate ? formatHospitalDate(state.preferredDate, locale) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {APPOINTMENT_BOOKING_COPY.step2.sessionHeading[locale]}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {APPOINTMENT_BOOKING_COPY.step2.sessions[state.preferredSession].label[locale]} (
                {APPOINTMENT_BOOKING_COPY.step2.sessions[state.preferredSession].timing[locale]})
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onEditStep(2)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-editorial border border-border-hairline bg-clinical-white px-3.5 py-1.5 text-caption font-semibold text-emerald-brand hover:border-emerald-brand disabled:opacity-50"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTe ? 'మార్చండి' : 'Edit'}</span>
          </button>
        </div>

        {/* Patient & Representative Details */}
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <dl className="space-y-2 text-body-sm">
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {APPOINTMENT_BOOKING_COPY.step3.patientNameLabel[locale]}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {state.patientDetails.patientFullName}
              </dd>
            </div>

            {state.patientDetails.isRepresentedPatient && (
              <div>
                <dt className="text-caption font-medium text-ink-muted">
                  {APPOINTMENT_BOOKING_COPY.step3.representativeNameLabel[locale]}
                </dt>
                <dd className="font-semibold text-navy-brand">
                  {state.patientDetails.representativeName} ({state.patientDetails.representativeRelationship})
                </dd>
              </div>
            )}

            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {APPOINTMENT_BOOKING_COPY.step3.phoneLabel[locale]}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {formatIndianPhoneDisplay(state.patientDetails.patientPhone)}
              </dd>
            </div>

            {state.patientDetails.patientEmail.trim() && (
              <div>
                <dt className="text-caption font-medium text-ink-muted">
                  {isTe ? 'ఇమెయిల్' : 'Email'}
                </dt>
                <dd className="font-semibold text-navy-brand">
                  {state.patientDetails.patientEmail.trim()}
                </dd>
              </div>
            )}

            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {APPOINTMENT_BOOKING_COPY.step3.commHeading[locale]}
              </dt>
              <dd className="text-navy-brand">
                {activeChannels.length > 0
                  ? activeChannels.join(' · ')
                  : isTe
                    ? 'ఆసుపత్రి రిసెప్షన్ సమన్వయం'
                    : 'Hospital reception follow-up'}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onEditStep(3)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-editorial border border-border-hairline bg-clinical-white px-3.5 py-1.5 text-caption font-semibold text-emerald-brand hover:border-emerald-brand disabled:opacity-50"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTe ? 'మార్చండి' : 'Edit'}</span>
          </button>
        </div>
      </div>

      {/* Required Privacy Notice Acknowledgement */}
      <div className="space-y-2 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <label className="flex cursor-pointer items-start gap-3 text-body-sm text-navy-brand">
          <input
            type="checkbox"
            checked={state.privacyAcknowledged}
            disabled={isSubmitting}
            onChange={(e) => onTogglePrivacyAcknowledged(e.target.checked)}
            aria-invalid={privacyError ? true : undefined}
            className="mt-1 h-4 w-4 shrink-0 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
          />
          <span className="space-y-1">
            <span className="block">{APPOINTMENT_BOOKING_COPY.step4.privacyCheckbox[locale]}</span>
            <span className="block text-caption text-ink-muted">
              <Link
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-emerald-brand underline underline-offset-4"
              >
                {APPOINTMENT_BOOKING_COPY.step4.privacyLinkText[locale]}
              </Link>
              {bookingConfig.requiredPrivacyPolicyVersionTag &&
                ` (${bookingConfig.requiredPrivacyPolicyVersionTag})`}
            </span>
          </span>
        </label>

        {privacyError && (
          <p role="alert" className="text-caption font-medium text-emergency-red">
            {privacyError}
          </p>
        )}
      </div>

      {/* Uncertain Submission Recovery Banner preserving same idempotencyKey */}
      {isUncertain && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-panel border border-gold-brand/50 bg-gold-brand/10 p-5 text-navy-brand"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
            <div className="space-y-3">
              <div>
                <p className="font-heading text-body-sm font-semibold">
                  {state.submissionErrorTitle ?? APPOINTMENT_BOOKING_COPY.step4.uncertainTitle[locale]}
                </p>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  {state.submissionErrorMessage ??
                    APPOINTMENT_BOOKING_COPY.step4.uncertainMessage[locale]}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="md"
                  isLoading={isSubmitting}
                  onClick={onSubmitRequest}
                  leftIcon={<RefreshCw className="h-4 w-4 text-gold-brand" />}
                >
                  {APPOINTMENT_BOOKING_COPY.step4.retrySafeButton[locale]}
                </Button>
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
                >
                  <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calm Accessible Submission Status Region */}
      {isSubmitting && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-editorial border border-emerald-brand/25 bg-sage-brand/45 px-4 py-3 text-body-sm font-medium text-navy-brand"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-brand" aria-hidden="true" />
          <span>{APPOINTMENT_BOOKING_COPY.step4.submittingLabel[locale]}</span>
        </div>
      )}

      {/* Step 04 Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-6">
        <Button
          variant="outline"
          size="lg"
          disabled={isSubmitting}
          onClick={onBackToDetails}
        >
          {APPOINTMENT_BOOKING_COPY.step4.backLabel[locale]}
        </Button>

        <Button
          type="button"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          onClick={onSubmitRequest}
          leftIcon={<CheckCircle2 className="h-4 w-4 text-gold-brand" />}
        >
          {isSubmitting
            ? APPOINTMENT_BOOKING_COPY.step4.submittingLabel[locale]
            : APPOINTMENT_BOOKING_COPY.step4.submitLabel[locale]}
        </Button>
      </div>
    </div>
  );
}
