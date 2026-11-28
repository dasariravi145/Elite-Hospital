'use client';

import { AlertCircle, CalendarClock, CheckCircle2, Phone, RefreshCw, XCircle } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { TrackingMutationBanner } from '@/features/appointments/tracking-state';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';
import { formatHospitalDate } from '@/lib/formatting';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface RescheduleProposalPanelProps {
  readonly appointment: PatientAppointmentStatusDTO;
  readonly proposalMutation: TrackingMutationBanner;
  readonly locale: Locale;
  readonly onRespondProposal: (decision: 'accept' | 'decline') => void;
}

function formatIstRange(startIso: string, endIso: string, locale: Locale): string {
  const fmt = new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${fmt.format(new Date(startIso))} – ${fmt.format(new Date(endIso))} IST`;
}

function formatIstExpiry(isoString: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(isoString));
}

/**
 * Side-by-side comparison for active reception-proposed alternative consultation timings.
 * Renders STRICTLY unexpired backend-confirmed proposal data and never auto-accepts.
 */
export function RescheduleProposalPanel({
  appointment,
  proposalMutation,
  locale,
  onRespondProposal,
}: RescheduleProposalPanelProps) {
  const isTe = locale === 'te';
  const proposal = appointment.pendingRescheduleProposal;

  if (
    appointment.status !== 'RESCHEDULE_PROPOSED' ||
    !proposal ||
    !appointment.managementEligibility.canRespondToRescheduleProposal
  ) {
    return null;
  }

  const isExpired = new Date(proposal.expiresAtIso).getTime() <= Date.now();
  if (isExpired) {
    return null;
  }

  const isSubmitting = proposalMutation.outcome === 'submitting';

  return (
    <section
      aria-labelledby="proposal-comparison-heading"
      className="space-y-5 rounded-panel border border-gold-brand/55 bg-gold-brand/10 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-brand/30 pb-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-gold-ink" aria-hidden="true" />
          <h3
            id="proposal-comparison-heading"
            className="font-heading text-title-sm font-semibold text-navy-brand"
          >
            {APPOINTMENT_TRACKING_COPY.reschedule.proposalHeading[locale]}
          </h3>
        </div>

        <span className="text-caption font-semibold text-ink-secondary">
          {isTe ? 'ప్రతిపాదన గడువు' : 'Offer valid until'}:{' '}
          {formatIstExpiry(proposal.expiresAtIso, locale)} IST
        </span>
      </div>

      {/* Comparison Cards Stack Naturally on 320px Mobile, Side-by-Side on Desktop */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-editorial border border-border-hairline bg-clinical-white p-4">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-ink-muted">
            {isTe ? 'మునుపటి అభ్యర్థన / ప్రస్తుత సమయం' : 'Previous Date & Request'}
          </p>
          <p className="mt-2 font-heading text-body font-semibold text-navy-brand">
            {appointment.confirmedStartAtIso
              ? formatHospitalDate(appointment.confirmedStartAtIso, locale)
              : formatHospitalDate(appointment.preferredDate, locale)}
          </p>
          <p className="mt-1 text-body-sm text-ink-secondary">
            {appointment.confirmedStartAtIso && appointment.confirmedEndAtIso
              ? formatIstRange(
                  appointment.confirmedStartAtIso,
                  appointment.confirmedEndAtIso,
                  locale,
                )
              : APPOINTMENT_BOOKING_COPY.step2.sessions[appointment.preferredSession].label[locale]}
          </p>
          {(appointment.confirmedConsultantDisplayName ??
            appointment.requestedConsultantDisplayName) && (
            <p className="mt-1 text-caption text-ink-muted">
              {appointment.confirmedConsultantDisplayName ??
                appointment.requestedConsultantDisplayName}
            </p>
          )}
        </div>

        <div className="rounded-editorial border border-emerald-brand/35 bg-sage-brand/45 p-4">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-emerald-brand">
            {isTe ? 'ప్రతిపాదించిన కొత్త సమయం' : 'Proposed Alternative Time'}
          </p>
          <p className="mt-2 font-heading text-body font-semibold text-navy-brand">
            {formatHospitalDate(proposal.proposedDate, locale)}
          </p>
          <p className="mt-1 text-body-sm font-medium text-navy-brand">
            {formatIstRange(proposal.proposedStartAtIso, proposal.proposedEndAtIso, locale)} (
            {proposal.proposedSession === 'morning'
              ? APPOINTMENT_BOOKING_COPY.step2.sessions.MORNING.label[locale]
              : APPOINTMENT_BOOKING_COPY.step2.sessions.EVENING.label[locale]}
            )
          </p>
          {proposal.proposedConsultantDisplayName && (
            <p className="mt-1 text-caption font-medium text-emerald-brand">
              {proposal.proposedConsultantDisplayName}
            </p>
          )}
        </div>
      </div>

      <p className="text-body-sm text-ink-secondary">
        {isTe
          ? 'మీరు కొత్త సమయాన్ని అంగీకరిస్తే మీ అపాయింట్మెంట్ వెంటనే ఈ సమయానికి నిర్ధారించబడుతుంది. తిరస్కరిస్తే రిసెప్షన్ మీ అభ్యర్థనను మళ్లీ సమీక్షిస్తుంది.'
          : 'Accepting updates and confirms your appointment for the proposed timing above. Declining returns your request to hospital reception for review.'}
      </p>

      {(proposalMutation.outcome === 'error' || proposalMutation.outcome === 'uncertain') &&
        proposalMutation.message && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-editorial border border-emergency-red/35 bg-emergency-soft p-3.5 text-body-sm text-navy-brand"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
            <div className="space-y-2">
              <p>{proposalMutation.message}</p>
              {proposalMutation.outcome === 'uncertain' && (
                <Button
                  variant="outline"
                  size="md"
                  disabled={isSubmitting}
                  onClick={() => onRespondProposal('accept')}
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
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          onClick={() => onRespondProposal('accept')}
          leftIcon={<CheckCircle2 className="h-4 w-4 text-gold-brand" />}
        >
          {APPOINTMENT_TRACKING_COPY.labels.acceptProposedAppointment[locale]}
        </Button>

        <Button
          variant="outline"
          size="lg"
          disabled={isSubmitting}
          onClick={() => onRespondProposal('decline')}
          leftIcon={<XCircle className="h-4 w-4 text-emergency-red" />}
        >
          {APPOINTMENT_TRACKING_COPY.labels.declineProposal[locale]}
        </Button>

        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 px-3 text-body-sm font-semibold text-emerald-brand hover:underline"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          <span>{APPOINTMENT_TRACKING_COPY.labels.contactReception[locale]}</span>
        </a>
      </div>
    </section>
  );
}
