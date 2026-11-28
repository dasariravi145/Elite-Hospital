import type { Metadata } from 'next';
import { toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { AppointmentTrackingPageView } from '@/components/pages/appointment-tracking-page-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'appointmentStatus',
  titleOverride: 'Track Your Appointment | Elite Hospital Tirupati',
  descriptionOverride:
    'Securely check your Elite Hospital appointment request, consultation status and available appointment management options.',
});

/**
 * Private-by-default tracking route (`/appointments/status`):
 * - Excluded from search indexing (`noindex`, `follow: false`, `nocache: true`)
 * - Never baked statically or reads URL patient tokens/references
 * - Computes authoritative Asia/Kolkata server today for rescheduling bounds
 */
export default function AppointmentStatusPage() {
  const serverTodayIst = toHospitalIsoDate(new Date());
  return <AppointmentTrackingPageView serverTodayIst={serverTodayIst} />;
}
