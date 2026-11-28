'use client';

import { useState } from 'react';
import {
  DEV_ONLY_CONSULTANT_FIXTURE,
  DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE,
} from '@/content/dev-fixtures';
import { getImageAssetByCategory } from '@/content/images';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { TREATMENTS_AND_SERVICES_REGISTRY } from '@/content/treatments';
import { useLanguage } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import {
  ConsultantProfileCard,
  ConsultantProfileFeature,
} from '@/components/medical/consultant-profile';
import { CareIndex } from '@/components/medical/care-index';
import {
  HospitalContactPanel,
  HospitalFacilityFeature,
  PatientGuidancePanel,
} from '@/components/medical/hospital-info-panels';
import { HospitalStatisticsStrip } from '@/components/medical/hospital-statistics-strip';
import { ImageGallery } from '@/components/medical/image-gallery';
import { MedicalImage } from '@/components/medical/medical-image';
import { PatientExperienceQuote } from '@/components/medical/patient-experience-quote';
import { SpecialityFeature } from '@/components/medical/speciality-feature';
import { TreatmentFeature } from '@/components/medical/treatment-feature';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Button, EmergencyCallButton } from '@/components/ui/button';
import { Container, Section } from '@/components/ui/container';
import {
  EditorialDivider,
  EditorialSection,
  ImageLedFeature,
  SignatureEditorialLine,
  TextLedFeature,
} from '@/components/ui/editorial';
import { FilterControls, SearchField } from '@/components/ui/filter-controls';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { EditorialStatement, SectionHeading } from '@/components/ui/section-heading';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { AccessibleTabs } from '@/components/ui/tabs';
import { Typography } from '@/components/ui/typography';

export function DesignSystemPreview() {
  const { locale } = useLanguage();
  const [filterValue, setFilterValue] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const exteriorAsset = getImageAssetByCategory('hospital_exterior');
  const orthoAsset = getImageAssetByCategory('orthopaedics');
  const firstSpeciality = SPECIALITIES_REGISTRY[0];
  const secondSpeciality = SPECIALITIES_REGISTRY[1];
  const firstTreatment = TREATMENTS_AND_SERVICES_REGISTRY[0];

  const filteredSpecialities = SPECIALITIES_REGISTRY.filter((item) =>
    item.name[locale].toLowerCase().includes(searchTerm.trim().toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-ivory-brand">
      <Section surface="emerald" className="py-10">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-caption font-semibold uppercase tracking-[0.14em] text-gold-brand">
                Private Development Preview · Disabled In Production
              </p>
              <h1 className="mt-2 font-heading text-title-lg font-semibold text-clinical-white">
                Elite Signature Care — Visual Component Library
              </h1>
            </div>
            <LanguageSwitcher />
          </div>
        </Container>
      </Section>

      <EditorialSection surface="ivory">
        <SectionHeading
          eyebrow="01 · Brand Colour Tokens & Typography"
          title="Good care begins with understanding you."
          subtitle="Editorial typography pairing Manrope, DM Sans, Playfair Display, and Noto Sans Telugu."
        />

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { name: 'Signature Emerald', hex: '#103D39', cls: 'bg-emerald-brand text-clinical-white' },
            { name: 'Deep Navy', hex: '#102A32', cls: 'bg-navy-brand text-clinical-white' },
            { name: 'Warm Ivory', hex: '#F7F5EF', cls: 'bg-ivory-brand text-navy-brand border border-border-hairline' },
            { name: 'Champagne Gold', hex: '#C49A62', cls: 'bg-gold-brand text-navy-brand' },
            { name: 'Soft Sage', hex: '#E3EFE9', cls: 'bg-sage-brand text-emerald-brand' },
            { name: 'Clinical White', hex: '#FFFFFF', cls: 'bg-clinical-white text-navy-brand border border-border-hairline' },
            { name: 'Emergency Red', hex: '#B42318', cls: 'bg-emergency-red text-clinical-white' },
          ].map((swatch) => (
            <div key={swatch.name} className="overflow-hidden rounded-editorial border border-border-hairline">
              <div className={`h-16 p-3 text-caption font-semibold ${swatch.cls}`}>
                {swatch.hex}
              </div>
              <p className="bg-clinical-white px-3 py-2 text-caption font-medium text-navy-brand">
                {swatch.name}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 space-y-4">
          <Typography variant="hero" as="h2">
            Display Headline · Manrope
          </Typography>
          <EditorialStatement quote="Caring Hands. Curing Hearts." />
          <Typography variant="telugu">
            తిరుపతి ఎలైట్ హాస్పిటల్ లో స్పష్టమైన మరియు గౌరవప్రదమైన తెలుగు సమాచారం.
          </Typography>
        </div>

        <EditorialDivider accent className="mt-8" />

        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="primary">Primary Action</Button>
          <Button variant="secondary">Secondary Sage</Button>
          <Button variant="outline">Outline</Button>
          <EmergencyCallButton />
        </div>
      </EditorialSection>

      <EditorialSection surface="white" withTopDivider>
        <SectionHeading
          eyebrow="02 · Hospital Statistics & Image Fallbacks"
          title="Verified Hospital Facts & Missing-Image Architecture"
        />

        <div className="mt-8 space-y-8">
          <HospitalStatisticsStrip locale={locale} includeSuppliedGoogleListing />

          {exteriorAsset && orthoAsset && (
            <ImageLedFeature
              media={<MedicalImage asset={exteriorAsset} locale={locale} />}
              content={
                <div className="space-y-4">
                  <SignatureEditorialLine />
                  <Typography variant="section-title">
                    Plan your visit to Elite Hospital.
                  </Typography>
                  <Typography variant="supporting">
                    Clean editorial fallback frames preserve proportions until verified
                    photographs are uploaded.
                  </Typography>
                  <ConsultationCta variant="reception" />
                </div>
              }
            />
          )}

          {orthoAsset && (
            <TextLedFeature
              content={
                <HospitalContactPanel locale={locale} />
              }
              media={<MedicalImage asset={orthoAsset} locale={locale} variant="facility" />}
            />
          )}
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SectionHeading
          eyebrow="03 · Specialities, Treatments & Care Index"
          title="Find the right care for your needs."
        />

        <div className="mt-8 space-y-8">
          <FilterControls
            label="Preview category filter"
            options={[
              { value: 'all', label: 'All Departments', count: SPECIALITIES_REGISTRY.length },
              { value: 'surgical', label: 'Surgical Consultations' },
            ]}
            selectedValue={filterValue}
            onChange={setFilterValue}
          />

          <SearchField
            label="Filter Specialities"
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search orthopaedics, dermatology…"
            resultCountMessage={`${filteredSpecialities.length} specialities shown`}
          />

          <CareIndex items={filteredSpecialities} locale={locale} />

          {firstSpeciality && (
            <SpecialityFeature speciality={firstSpeciality} variant="detailed" locale={locale} />
          )}
          {secondSpeciality && (
            <SpecialityFeature speciality={secondSpeciality} variant="related" locale={locale} />
          )}
          {firstTreatment && <TreatmentFeature item={firstTreatment} locale={locale} />}
        </div>
      </EditorialSection>

      <EditorialSection surface="white" withTopDivider>
        <SectionHeading
          eyebrow="04 · Dev-Only Fixtures (Test Data)"
          title="Meet the people behind your care."
          subtitle="Fixtures below carry isTestFixture: true and are strictly suppressed outside this dev-only preview."
        />

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <ConsultantProfileCard
              consultant={DEV_ONLY_CONSULTANT_FIXTURE}
              locale={locale}
              allowDevPreviewFixture
            />
          </div>
          <div className="space-y-6 lg:col-span-8">
            <ConsultantProfileFeature
              consultant={DEV_ONLY_CONSULTANT_FIXTURE}
              locale={locale}
              allowDevPreviewFixture
            />
            <PatientExperienceQuote
              review={DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE}
              locale={locale}
              allowDevPreviewFixture
            />
          </div>
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SectionHeading
          eyebrow="05 · Interactive & State Components"
          title="Accessible Accordions, Tabs, Gallery & States"
        />

        <div className="mt-8 space-y-10">
          <AccessibleTabs
            label="Component state tabs"
            items={[
              {
                id: 'guidance',
                label: 'Guidance & Accordion',
                content: (
                  <div className="space-y-6">
                    <PatientGuidancePanel
                      title="Before Your OPD Visit"
                      points={[
                        'Arrive 15 minutes prior to your confirmed consultation slot.',
                        'Bring prior prescriptions or X-ray films if relevant.',
                      ]}
                      locale={locale}
                    />
                    <EditorialAccordion
                      items={[
                        {
                          id: 'opd',
                          title: 'What are the OPD timings?',
                          content: 'Monday to Saturday: 9:30 AM – 1:30 PM & 4:00 PM – 7:30 PM.',
                        },
                        {
                          id: 'emergency',
                          title: 'How can urgent cases reach reception?',
                          content: 'Call 077998 10077 or dial 112 in critical emergencies.',
                        },
                      ]}
                    />
                  </div>
                ),
              },
              {
                id: 'states',
                label: 'Facility & Feedback States',
                content: (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <HospitalFacilityFeature
                      title="Pharmacy & X-ray"
                      description="On-campus dispensing and diagnostic radiography support."
                      locale={locale}
                    />
                    <LoadingState />
                    <EmptyState
                      title="No records matched"
                      description="Try clearing filters or calling reception."
                    />
                    <ErrorState
                      title="Connection interrupted"
                      description="Please retry or call 077998 10077."
                    />
                  </div>
                ),
              },
              {
                id: 'gallery',
                label: 'Gallery Preview',
                content: (
                  <ImageGallery
                    assets={exteriorAsset ? [exteriorAsset] : []}
                    locale={locale}
                  />
                ),
              },
            ]}
          />
        </div>
      </EditorialSection>
    </div>
  );
}
