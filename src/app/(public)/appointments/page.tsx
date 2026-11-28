import type { Metadata } from 'next';
import type { InitialUrlPreselection } from '@/features/appointments/booking-state';
import { toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { AppointmentsPageView } from '@/components/pages/appointments-page-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'appointments',
  titleOverride: 'Request an Appointment | Elite Hospital Tirupati',
  descriptionOverride:
    'Request a consultation at Elite Hospital, Tirupati. Choose your preferred medical speciality, consultant, date and session for hospital confirmation.',
});

interface AppointmentsPageProps {
  readonly searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleQueryParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const raw = params[key];
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
  return undefined;
}

/**
 * `/appointments` Server Component:
 * Computes authoritative hospital-local today (`Asia/Kolkata`) on the server
 * and passes ONLY whitelisted, strictly non-PII preselection identifiers.
 */
export default async function AppointmentsPage({ searchParams }: AppointmentsPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const serverTodayIst = toHospitalIsoDate(new Date());

  const initialPreselection: InitialUrlPreselection = {
    speciality: readSingleQueryParam(resolvedSearchParams, 'speciality'),
    consultant: readSingleQueryParam(resolvedSearchParams, 'consultant'),
    date: readSingleQueryParam(resolvedSearchParams, 'date'),
    session: readSingleQueryParam(resolvedSearchParams, 'session'),
    type:
      readSingleQueryParam(resolvedSearchParams, 'type') ??
      readSingleQueryParam(resolvedSearchParams, 'consultationType'),
  };

  return (
    <AppointmentsPageView
      serverTodayIst={serverTodayIst}
      initialPreselection={initialPreselection}
    />
  );
}
