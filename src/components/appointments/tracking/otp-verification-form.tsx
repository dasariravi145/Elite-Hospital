'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Phone, RefreshCw } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { ActiveVerificationChallengeMeta } from '@/features/appointments/tracking-state';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';

export interface OtpVerificationFormProps {
  readonly referenceCode: string;
  readonly challenge: ActiveVerificationChallengeMeta;
  readonly otpCodeInput: string;
  readonly confirmInProgress: boolean;
  readonly resendInProgress: boolean;
  readonly errorBanner: { readonly title: string; readonly message: string } | null;
  readonly locale: Locale;
  readonly onChangeOtp: (value: string) => void;
  readonly onSubmitVerifyOtp: () => void;
  readonly onResendOtp: () => void;
  readonly onBackToReference: () => void;
}

/**
 * Accessible Single-Input 6-Digit Verification Challenge Form.
 * Supports one-time-code autocomplete & clean digit paste without multi-box navigation traps,
 * auto-submission of incomplete codes, or persistent OTP browser storage.
 */
export function OtpVerificationForm({
  referenceCode,
  challenge,
  otpCodeInput,
  confirmInProgress,
  resendInProgress,
  errorBanner,
  locale,
  onChangeOtp,
  onSubmitVerifyOtp,
  onResendOtp,
  onBackToReference,
}: OtpVerificationFormProps) {
  const isTe = locale === 'te';
  const [nowEpochMs, setNowEpochMs] = useState(() => Date.now());
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowEpochMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const resendWaitSeconds = Math.max(
    0,
    Math.ceil((challenge.resendAllowedAtEpochMs - nowEpochMs) / 1000),
  );
  const isExpiredLocally = nowEpochMs >= challenge.expiresAtEpochMs;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(otpCodeInput)) {
      setLocalError(
        isTe
          ? 'దయచేసి 6 అంకెల ధృవీకరణ కోడ్‌ను పూర్తిగా నమోదు చేయండి.'
          : 'Please enter all 6 numeric digits of your verification code.',
      );
      return;
    }
    setLocalError(null);
    onSubmitVerifyOtp();
  };

  return (
    <div className="space-y-6 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-8">
      <div className="space-y-2 border-b border-border-hairline pb-4">
        <p className="text-caption font-semibold uppercase tracking-[0.1em] text-gold-ink">
          {APPOINTMENT_TRACKING_COPY.labels.appointmentReference[locale]}: {referenceCode}
        </p>
        <h2 className="font-heading text-title-md font-semibold text-navy-brand">
          {APPOINTMENT_TRACKING_COPY.verificationStep.heading[locale]}
        </h2>
        <div
          role="status"
          aria-live="polite"
          className="rounded-editorial border border-emerald-brand/25 bg-sage-brand/45 p-3.5 text-body-sm text-navy-brand"
        >
          {APPOINTMENT_TRACKING_COPY.verificationStep.genericSentMessage[locale]}
        </div>
      </div>

      {errorBanner && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-editorial border border-emergency-red/35 bg-emergency-soft p-4 text-body-sm text-navy-brand"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />
          <div>
            <p className="font-semibold text-emergency-red">{errorBanner.title}</p>
            <p className="mt-0.5 text-ink-secondary">{errorBanner.message}</p>
          </div>
        </div>
      )}

      {isExpiredLocally && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-editorial border border-gold-brand/45 bg-gold-brand/10 p-4 text-body-sm text-navy-brand"
        >
          {isTe
            ? 'ఈ ధృవీకరణ కోడ్ గడువు ముగిసి ఉండవచ్చు. దయచేసి "కోడ్‌ను మళ్లీ పంపండి" ఎంచుకోండి.'
            : 'This verification challenge may have expired. Request a new code below or contact reception.'}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          id="tracking-otp-input"
          label={APPOINTMENT_TRACKING_COPY.labels.verificationCode[locale]}
          required
          hint={APPOINTMENT_TRACKING_COPY.verificationStep.codeHint[locale]}
          error={localError ?? undefined}
        >
          {(props) => (
            <Input
              {...props}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={12}
              value={otpCodeInput}
              disabled={confirmInProgress}
              hasError={Boolean(localError)}
              className="max-w-xs font-heading text-title-sm tracking-[0.28em]"
              onChange={(e) => {
                setLocalError(null);
                onChangeOtp(e.target.value);
              }}
            />
          )}
        </FormField>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={confirmInProgress}
            disabled={confirmInProgress}
            leftIcon={<CheckCircle2 className="h-4 w-4 text-gold-brand" />}
          >
            {confirmInProgress
              ? APPOINTMENT_TRACKING_COPY.verificationStep.verifyingLabel[locale]
              : APPOINTMENT_TRACKING_COPY.verificationStep.verifyButton[locale]}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="lg"
            isLoading={resendInProgress}
            disabled={confirmInProgress || resendInProgress || resendWaitSeconds > 0}
            onClick={onResendOtp}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            {resendWaitSeconds > 0
              ? isTe
                ? `మళ్లీ పంపండి (${resendWaitSeconds}సె)`
                : `${APPOINTMENT_TRACKING_COPY.labels.resendCode[locale]} (${resendWaitSeconds}s)`
              : APPOINTMENT_TRACKING_COPY.labels.resendCode[locale]}
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4 text-body-sm">
        <button
          type="button"
          disabled={confirmInProgress}
          onClick={onBackToReference}
          className="inline-flex min-h-[38px] items-center gap-1.5 font-semibold text-navy-brand hover:text-emerald-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{APPOINTMENT_TRACKING_COPY.verificationStep.changeReference[locale]}</span>
        </button>

        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[38px] items-center gap-1.5 font-semibold text-emerald-brand hover:underline"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          <span>
            {APPOINTMENT_TRACKING_COPY.labels.contactReception[locale]}:{' '}
            {HOSPITAL_CONFIG.contact.primaryDisplay}
          </span>
        </a>
      </div>
    </div>
  );
}
