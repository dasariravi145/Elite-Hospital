'use client';

import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  LogOut,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { AppointmentLifecycleStatus } from '@/domain/appointments/types';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface AppointmentStatusHeaderProps {
  readonly appointment: PatientAppointmentStatusDTO;
  readonly statusRefreshing: boolean;
  readonly locale: Locale;
  readonly onRefreshStatus: () => void;
  readonly onEndSecureSession: () => void;
}

function getStatusVisualTone(status: AppointmentLifecycleStatus): {
  readonly containerClass: string;
  readonly pillClass: string;
  readonly kind: 'confirmed' | 'pending' | 'proposed' | 'negative';
} {
  switch (status) {
    case 'CONFIRMED':
    case 'CHECKED_IN':
    case 'COMPLETED':
      return {
        containerClass: 'border-emerald-brand/35 bg-sage-brand/45',
        pillClass: 'border-emerald-brand/40 bg-emerald-brand text-clinical-white',
        kind: 'confirmed',
      };
    case 'RESCHEDULE_PROPOSED':
      return {
        containerClass: 'border-gold-brand/55 bg-gold-brand/15',
        pillClass: 'border-gold-brand bg-gold-brand/25 text-navy-brand',
        kind: 'proposed',
      };
    case 'CANCELLED':
    case 'DECLINED':
    case 'NO_SHOW':
    case 'EXPIRED':
      return {
        containerClass: 'border-emergency-red/35 bg-emergency-soft/75',
        pillClass: 'border-emergency-red/40 bg-emergency-red text-clinical-white',
        kind: 'negative',
      };
    default:
      return {
        containerClass: 'border-border-hairline bg-ivory-elevated',
        pillClass: 'border-gold-brand/45 bg-clinical-white text-navy-brand',
        kind: 'pending',
      };
  }
}

export function renderStatusIcon(status: AppointmentLifecycleStatus) {
  switch (status) {
    case 'CONFIRMED':
    case 'CHECKED_IN':
    case 'COMPLETED':
      return <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />;
    case 'RESCHEDULE_PROPOSED':
      return <CalendarClock className="h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />;
    case 'CANCELLED':
    case 'DECLINED':
    case 'NO_SHOW':
      return <XCircle className="h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />;
    case 'EXPIRED':
      return <AlertCircle className="h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />;
    default:
      return <Clock className="h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />;
  }
}

/**
 * Top authorised workspace banner rendering distinct text, icon, and surface contrast
 * across all 10 backend lifecycle statuses alongside manual refresh and session logout.
 */
export function AppointmentStatusHeader({
  appointment,
  statusRefreshing,
  locale,
  onRefreshStatus,
  onEndSecureSession,
}: AppointmentStatusHeaderProps) {
  const statusCopy = APPOINTMENT_TRACKING_COPY.statuses[appointment.status];
  const tone = getStatusVisualTone(appointment.status);

  return (
    <div
      className={cn(
        'space-y-4 rounded-panel border p-5 shadow-editorial sm:p-7',
        tone.containerClass,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-caption font-semibold',
              tone.pillClass,
            )}
          >
            <span>{statusCopy.label[locale]}</span>
          </span>
          <span className="font-heading text-body-sm font-semibold text-navy-brand">
            {APPOINTMENT_TRACKING_COPY.labels.appointmentReference[locale]}:{' '}
            {appointment.referenceCode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="md"
            isLoading={statusRefreshing}
            disabled={statusRefreshing}
            onClick={onRefreshStatus}
            leftIcon={<RefreshCw className="h-4 w-4 text-emerald-brand" />}
          >
            {APPOINTMENT_TRACKING_COPY.dashboard.refreshButton[locale]}
          </Button>

          <Button
            variant="outline"
            size="md"
            onClick={onEndSecureSession}
            leftIcon={<LogOut className="h-4 w-4 text-navy-brand" />}
          >
            {APPOINTMENT_TRACKING_COPY.labels.endSecureSession[locale]}
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <span className="mt-1">{renderStatusIcon(appointment.status)}</span>
        <div className="space-y-1">
          <h2
            tabIndex={-1}
            className="font-heading text-title-lg font-semibold text-navy-brand focus:outline-none"
          >
            {statusCopy.headline[locale]}
          </h2>
          <p className="max-w-reading text-body-sm text-ink-secondary">
            {appointment.nextStepGuidance || appointment.statusHeadline}
          </p>
        </div>
      </div>
    </div>
  );
}
