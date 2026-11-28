'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, HelpCircle, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { VerificationChannel } from '@/domain/appointments/types';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import {
  isValidAppointmentReferenceFormat,
  normalizeAppointmentReferenceInput,
} from '@/features/appointments/tracking-state';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';

export interface ReferenceVerificationFormProps {
  readonly referenceCodeInput: string;
  readonly selectedChannel: VerificationChannel;
  readonly operationalChannels: ReadonlyArray<VerificationChannel>;
  readonly honeypot: string;
  readonly requestInProgress: boolean;
  readonly errorBanner: { readonly title: string; readonly message: string } | null;
  readonly locale: Locale;
  readonly onChangeReference: (value: string) => void;
  readonly onSelectChannel: (channel: VerificationChannel) => void;
  readonly onChangeHoneypot: (value: string) => void;
  readonly onSubmitRequestOtp: (normalizedRef: string) => void;
}

const CHANNEL_COPY: Record<
  VerificationChannel,
  { readonly en: string; readonly te: string; readonly descEn: string; readonly descTe: string }
> = {
  sms: {
    en: 'SMS Verification Code',
    te: 'ఎస్ఎంఎస్ (SMS) ధృవీకరణ కోడ్',
    descEn: 'Send a 6-digit code to the registered telephone number on record.',
    descTe: 'ఆసుపత్రి రికార్డులో ఉన్న ఫోన్ నంబర్‌కు 6 అంకెల కోడ్ వస్తుంది.',
  },
  email: {
    en: 'Email Verification Code',
    te: 'ఇమెయిల్ ధృవీకరణ కోడ్',
    descEn: 'Send a 6-digit code if an email address was included with the request.',
    descTe: 'అభ్యర్థనలో ఇమెయిల్ ఇచ్చినట్లయితే దానికి 6 అంకెల కోడ్ వస్తుంది.',
  },
  whatsapp: {
    en: 'WhatsApp Verification Code',
    te: 'వాట్సాప్ ధృవీకరణ కోడ్',
    descEn: 'Approved WhatsApp verification channel.',
    descTe: 'ఆమోదించబడిన వాట్సాప్ ధృవీకరణ ఛానల్.',
  },
};

/**
 * Appointment Reference Entry & Approved Channel Selector.
 * Strictly avoids typing-time existence checks, arbitrary destination inputs,
 * or unrestricted telephone search.
 */
export function ReferenceVerificationForm({
  referenceCodeInput,
  selectedChannel,
  operationalChannels,
  honeypot,
  requestInProgress,
  errorBanner,
  locale,
  onChangeReference,
  onSelectChannel,
  onChangeHoneypot,
  onSubmitRequestOtp,
}: ReferenceVerificationFormProps) {
  const isTe = locale === 'te';
  const [formatError, setFormatError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeAppointmentReferenceInput(referenceCodeInput);
    onChangeReference(normalized);

    if (!isValidAppointmentReferenceFormat(normalized)) {
      setFormatError(
        isTe
          ? 'సరైన అపాయింట్మెంట్ రిఫరెన్స్ నంబర్ నమోదు చేయండి (ఉదా: EH-20261130-ABCD1234).'
          : 'Enter a valid appointment reference format (for example: EH-20261130-ABCD1234).',
      );
      return;
    }

    setFormatError(null);
    onSubmitRequestOtp(normalized);
  };

  return (
    <div className="space-y-7">
      <form onSubmit={handleSubmit} noValidate className="space-y-6 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-8">
        <div className="border-b border-border-hairline pb-4">
          <h2 className="font-heading text-title-md font-semibold text-navy-brand">
            {APPOINTMENT_TRACKING_COPY.referenceStep.heading[locale]}
          </h2>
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

        <FormField
          id="tracking-reference-input"
          label={APPOINTMENT_TRACKING_COPY.labels.appointmentReference[locale]}
          required
          hint={APPOINTMENT_TRACKING_COPY.referenceStep.hint[locale]}
          error={formatError ?? undefined}
        >
          {(props) => (
            <Input
              {...props}
              value={referenceCodeInput}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={32}
              hasError={Boolean(formatError)}
              onBlur={() => {
                onChangeReference(normalizeAppointmentReferenceInput(referenceCodeInput));
              }}
              onChange={(e) => {
                setFormatError(null);
                onChangeReference(e.target.value);
              }}
            />
          )}
        </FormField>

        {/* Approved Operational Channel Selector */}
        <fieldset className="space-y-3 border-t border-border-hairline pt-5">
          <legend className="font-heading text-body font-semibold text-navy-brand">
            {APPOINTMENT_TRACKING_COPY.referenceStep.channelHeading[locale]}
          </legend>
          <p className="text-caption text-ink-muted">
            {APPOINTMENT_TRACKING_COPY.referenceStep.channelNotice[locale]}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {operationalChannels.map((ch) => {
              const copy = CHANNEL_COPY[ch];
              const isSelected = selectedChannel === ch;
              const radioId = `verif-channel-${ch}`;
              return (
                <label
                  key={ch}
                  htmlFor={radioId}
                  className={cn(
                    'flex cursor-pointer items-start justify-between gap-3 rounded-panel border p-4 transition-colors focus-within:ring-2 focus-within:ring-emerald-brand',
                    isSelected
                      ? 'border-emerald-brand bg-sage-brand/45'
                      : 'border-border-hairline bg-ivory-elevated hover:border-emerald-brand/50',
                  )}
                >
                  <input
                    id={radioId}
                    type="radio"
                    name="verification-channel"
                    value={ch}
                    checked={isSelected}
                    onChange={() => onSelectChannel(ch)}
                    className="sr-only"
                  />
                  <span>
                    <span className="block font-heading text-body-sm font-semibold text-navy-brand">
                      {isTe ? copy.te : copy.en}
                    </span>
                    <span className="mt-1 block text-caption text-ink-secondary">
                      {isTe ? copy.descTe : copy.descEn}
                    </span>
                  </span>
                  {isSelected && (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="hidden" aria-hidden="true">
          <label htmlFor="tracking-hp-field">Website</label>
          <input
            id="tracking-hp-field"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => onChangeHoneypot(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={requestInProgress}
            disabled={requestInProgress}
            rightIcon={<ArrowRight className="h-4 w-4 text-gold-brand" />}
          >
            {APPOINTMENT_TRACKING_COPY.referenceStep.continueAction[locale]}
          </Button>
        </div>
      </form>

      {/* Lost Appointment Reference Assistance */}
      <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div className="space-y-3">
            <div>
              <h3 className="font-heading text-body font-semibold text-navy-brand">
                {APPOINTMENT_TRACKING_COPY.referenceStep.lostHeading[locale]}
              </h3>
              <p className="mt-1 text-body-sm text-ink-secondary">
                {APPOINTMENT_TRACKING_COPY.referenceStep.lostBody[locale]}
              </p>
              <p className="mt-1 text-caption text-ink-muted">
                {isTe
                  ? 'రోగుల గోప్యత కోసం ఫోన్ నంబర్ ద్వారా బహిరంగ శోధన అందుబాటులో ఉండదు.'
                  : 'For patient privacy, unrestricted appointment searches by phone number are not provided publicly.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-caption font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <Phone className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
                <span>
                  {isTe ? 'ఎలైట్ హాస్పిటల్‌కు కాల్ చేయండి' : 'Call Elite Hospital'}:{' '}
                  {HOSPITAL_CONFIG.contact.primaryDisplay}
                </span>
              </a>
              <Link
                href="/appointments"
                className="inline-flex min-h-[42px] items-center rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
              >
                {isTe ? 'అపాయింట్మెంట్ బుకింగ్' : 'Return to Appointment Booking'}
              </Link>
              <Link
                href="/patient-guide"
                className="inline-flex min-h-[42px] items-center rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
              >
                {isTe ? 'రోగుల మార్గదర్శి' : 'Patient Guide'}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
