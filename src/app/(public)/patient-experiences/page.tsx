import type { Metadata } from 'next';
import { PatientExperiencesPageView } from '@/components/pages/patient-experiences-view';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { listPublicPatientExperiencesLive } from '@/services/admin/public-cms-live-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'patientExperiences',
});

export default async function PatientExperiencesPage() {
  const experiences = await listPublicPatientExperiencesLive();
  return <PatientExperiencesPageView experiences={experiences} />;
}
