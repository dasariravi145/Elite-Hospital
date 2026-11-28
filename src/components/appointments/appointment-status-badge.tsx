import { APPOINTMENT_STATUS_CATALOG } from '@/features/appointments/appointment-lifecycle';
import { StatusIndicator } from '@/components/ui/badge';
import type { AppointmentStatus } from '@/types/appointments';
import type { Locale } from '@/types/i18n';

export interface AppointmentStatusBadgeProps {
  status: AppointmentStatus;
  locale?: Locale;
  className?: string;
}

export function AppointmentStatusBadge({
  status,
  locale = 'en',
  className,
}: AppointmentStatusBadgeProps) {
  const metadata = APPOINTMENT_STATUS_CATALOG[status];
  return (
    <StatusIndicator
      label={metadata.label[locale]}
      tone={metadata.tone}
      className={className}
    />
  );
}
