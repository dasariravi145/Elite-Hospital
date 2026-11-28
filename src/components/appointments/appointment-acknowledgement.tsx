'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Home,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { isRouteAvailable } from '@/config/navigation';
import type { PublicAppointmentDTO } from '@/domain/appointments/types';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { setTransientReferenceHandoff } from '@/features/appointments/tracking-state';
import type {
  PublicBookingConfigurationDTO,
  PublicSpecialityClientItem,
} from '@/lib/api/client-contracts';
import { formatHospitalDate } from '@/lib/formatting';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface AppointmentRequestAcknowledgementProps {
  readonly appointment: PublicAppointmentDTO;
  readonly serverAcknowledgement: string;
  readonly specialities: ReadonlyArray<PublicSpecialityClientItem>;
  readonly bookingConfig: PublicBookingConfigurationDTO;
  readonly locale: Locale;
  readonly onSubmitAnother: () => void;
}

/**
 * Genuine appointment request acknowledgement displaying ONLY backend-confirmed response
 * fields without inventing confirmation times, slot allocations, or delivery claims.
 */
export function AppointmentRequestAcknowledgement({
  appointment,
  serverAcknowledgement,
  specialities,
  bookingConfig,
  locale,
  onSubmitAnother,
}: AppointmentRequestAcknowledgementProps) {
  const isTe = locale === 'te';
  const [copied, setCopied] = useState(false);

  const matchedSpec = specialities.find((s) => s.slug === appointment.specialitySlug);
  const specLabel = matchedSpec
    ? isTe
      ? matchedSpec.nameTe
      : matchedSpec.nameEn
    : appointment.specialitySlug;

  const statusTrackingOperational =
    bookingConfig.patientStatusLookupEnabled && isRouteAvailable('appointmentStatus');

  const handleCopyReference = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appointment.referenceCode);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 3500);
      }
    } catch {
      // Clipboard API may be restricted in non-secure test contexts; fail silently
    }
  };

  return (
    <div
      role="region"
      aria-labelledby="appointment-acknowledgement-heading"
      className="space-y-6 rounded-panel border border-emerald-brand/30 bg-clinical-white p-6 shadow-editorial sm:p-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold-brand/45 bg-gold-brand/15 px-3.5 py-1.5 text-caption font-semibold text-navy-brand">
          <span className="h-2 w-2 rounded-full bg-gold-ink" aria-hidden="true" />
          <span>{APPOINTMENT_BOOKING_COPY.acknowledgement.statusLabel[locale]}</span>
        </div>

        <span className="text-caption font-medium text-ink-muted">
          Status: {appointment.status}
        </span>
      </div>

      <div className="flex items-start gap-3.5">
        <span className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="space-y-2">
          <h2
            id="appointment-acknowledgement-heading"
            className="font-heading text-title-lg font-semibold text-navy-brand"
          >
            {APPOINTMENT_BOOKING_COPY.acknowledgement.headline[locale]}
          </h2>
          <p className="max-w-reading text-body text-ink-secondary">
            {serverAcknowledgement || APPOINTMENT_BOOKING_COPY.acknowledgement.supportingCopy[locale]}
          </p>
          <p className="max-w-reading text-body-sm text-ink-muted">
            {APPOINTMENT_BOOKING_COPY.acknowledgement.supportingCopy[locale]}
          </p>
        </div>
      </div>

      {/* Reference Card */}
      <div className="flex flex-col gap-4 rounded-panel border border-emerald-brand/25 bg-ivory-elevated p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.1em] text-gold-ink">
            {APPOINTMENT_BOOKING_COPY.acknowledgement.referenceLabel[locale]}
          </p>
          <p className="mt-1 font-heading text-title-lg font-semibold tracking-wide text-navy-brand">
            {appointment.referenceCode}
          </p>
        </div>

        <Button
          variant="outline"
          size="md"
          onClick={handleCopyReference}
          leftIcon={
            copied ? (
              <Check className="h-4 w-4 text-emerald-brand" />
            ) : (
              <ClipboardCopy className="h-4 w-4 text-emerald-brand" />
            )
          }
        >
          {copied
            ? APPOINTMENT_BOOKING_COPY.acknowledgement.copiedReference[locale]
            : APPOINTMENT_BOOKING_COPY.acknowledgement.copyReference[locale]}
        </Button>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {copied ? APPOINTMENT_BOOKING_COPY.acknowledgement.copiedReference[locale] : ''}
      </span>

      {/* Backend-confirmed non-PII Summary */}
      <dl className="grid grid-cols-1 gap-4 rounded-editorial border border-border-hairline bg-ivory-brand/60 p-5 text-body-sm sm:grid-cols-2">
        <div>
          <dt className="text-caption font-medium text-ink-muted">
            {isTe ? 'వైద్య విభాగం' : 'Requested Speciality'}
          </dt>
          <dd className="mt-0.5 font-semibold text-navy-brand">{specLabel}</dd>
        </div>

        <div>
          <dt className="text-caption font-medium text-ink-muted">
            {isTe ? 'వైద్యుల ఎంపిక' : 'Consultant Selection'}
          </dt>
          <dd className="mt-0.5 font-semibold text-navy-brand">
            {appointment.consultantDisplayName ??
              APPOINTMENT_BOOKING_COPY.step1.noPreferenceTitle[locale]}
          </dd>
        </div>

        <div>
          <dt className="text-caption font-medium text-ink-muted">
            {isTe ? 'కోరుకున్న తేదీ (IST)' : 'Preferred Consultation Date'}
          </dt>
          <dd className="mt-0.5 font-semibold text-navy-brand">
            {formatHospitalDate(appointment.preferredDate, locale)}
          </dd>
        </div>

        <div>
          <dt className="text-caption font-medium text-ink-muted">
            {isTe ? 'కోరుకున్న సమయం' : 'Preferred Session'}
          </dt>
          <dd className="mt-0.5 font-semibold text-navy-brand">
            {APPOINTMENT_BOOKING_COPY.step2.sessions[appointment.preferredSession].label[locale]}
          </dd>
        </div>
      </dl>

      {/* Honest Status Tracking Availability */}
      {!statusTrackingOperational && (
        <p className="rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-3 text-body-sm text-ink-secondary">
          {APPOINTMENT_BOOKING_COPY.acknowledgement.trackingUnavailableNotice[locale]}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3 border-t border-border-hairline pt-5">
        {statusTrackingOperational && (
          <Link
            href="/appointments/status"
            onClick={() => setTransientReferenceHandoff(appointment.referenceCode)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
          >
            <span>{APPOINTMENT_BOOKING_COPY.acknowledgement.checkStatus[locale]}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}

        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
        >
          <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>
            {isTe ? 'ఎలైట్ హాస్పిటల్‌కు కాల్ చేయండి' : 'Call Elite Hospital'}:{' '}
            {HOSPITAL_CONFIG.contact.primaryDisplay}
          </span>
        </a>

        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
        >
          <Home className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span>{isTe ? 'హోమ్ పేజీకి వెళ్లండి' : 'Return to Homepage'}</span>
        </Link>

        <Button variant="ghost" size="md" onClick={onSubmitAnother}>
          {APPOINTMENT_BOOKING_COPY.acknowledgement.newRequest[locale]}
        </Button>
      </div>

      {/* Emergency notice */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-editorial border border-emergency-red/25 bg-emergency-soft p-3.5 text-caption text-navy-brand"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
        <span>{APPOINTMENT_BOOKING_COPY.emergency.notice[locale]}</span>
      </div>
    </div>
  );
}
