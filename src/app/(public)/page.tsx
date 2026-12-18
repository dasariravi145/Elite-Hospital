import type { Metadata } from 'next';
import { AboutHospitalFeature } from '@/components/home/about-hospital-feature';
import { CinematicArchitecturalReveal } from '@/components/home/cinematic-architectural-reveal';
import { CinematicInteriorChapters } from '@/components/home/cinematic-interior-chapters';
import { ConsultantDiscoverySection } from '@/components/home/consultant-discovery-section';
import { ConsultationPreferencePanel } from '@/components/home/consultation-preference-panel';
import { FinalConsultationCTA } from '@/components/home/final-consultation-cta';
import { HealthInformationPreview } from '@/components/home/health-information-preview';
import { HomepageFAQ } from '@/components/home/homepage-faq';
import { HospitalFacilitiesPreview } from '@/components/home/hospital-facilities-preview';
import { HospitalInformationStrip } from '@/components/home/hospital-information-strip';
import { HospitalLocationSection } from '@/components/home/hospital-location-section';
import { PatientExperienceSection } from '@/components/home/patient-experience-section';
import { PatientQuickActions } from '@/components/home/patient-quick-actions';
import { PatientSupportSection } from '@/components/home/patient-support-section';
import { SignatureCareIndex } from '@/components/home/signature-care-index';
import { SignatureHero } from '@/components/home/signature-hero';
import { TreatmentDirectoryPreview } from '@/components/home/treatment-directory-preview';
import { VirtualHospitalInvitation } from '@/components/home/virtual-hospital-invitation';
import { PublicAnnouncementsStrip } from '@/components/shared/public-announcements-strip';
import { StructuredCmsBlocksRenderer } from '@/components/shared/structured-cms-blocks-renderer';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import {
  getPublicCmsPageLive,
  listPublicAnnouncementsLive,
  listPublicPatientExperiencesLive,
} from '@/services/admin/public-cms-live-service';
import { listPublicConsultantsLive } from '@/services/admin/public-content-invalidation-service';

export const revalidate = 300;

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'home' });

export default async function HomePage() {
  const [{ consultants }, announcements, homepageCms, experiences] =
    await Promise.all([
      listPublicConsultantsLive(),
      listPublicAnnouncementsLive('/'),
      getPublicCmsPageLive('homepage'),
      listPublicPatientExperiencesLive(),
    ]);

  return (
    <>
      <PublicAnnouncementsStrip announcements={announcements} />
      <SignatureHero />
      <CinematicArchitecturalReveal />
      <HospitalInformationStrip />
      {homepageCms && homepageCms.blocks.length > 0 && (
        <div className="mx-auto max-w-content px-4 py-8 sm:px-6 lg:px-8">
          <StructuredCmsBlocksRenderer blocks={homepageCms.blocks} />
        </div>
      )}
      <CinematicInteriorChapters />
      <PatientQuickActions />
      <SignatureCareIndex />
      <AboutHospitalFeature />
      <ConsultantDiscoverySection consultants={consultants} />
      <TreatmentDirectoryPreview />
      <HospitalFacilitiesPreview />
      <ConsultationPreferencePanel />
      <PatientExperienceSection experiences={experiences} />
      <PatientSupportSection />
      <HealthInformationPreview />
      <HomepageFAQ />
      <VirtualHospitalInvitation />
      <HospitalLocationSection />
      <FinalConsultationCTA />
    </>
  );
}
