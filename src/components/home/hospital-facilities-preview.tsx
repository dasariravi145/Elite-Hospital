'use client';

import { ArrowRight, BedDouble, HeartPulse, Pill, Scan, ShieldAlert } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { getImageAssetById } from '@/content/images';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { FacilityImage } from '@/components/medical/medical-image';
import { Container } from '@/components/ui/container';
import { ImageLedFeature } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 09: Image-led hospital facilities overview displaying strictly supplied
 * hospital bed capacity, ICU count, Pharmacy, X-ray, and emergency assistance guidance.
 */
export function HospitalFacilitiesPreview() {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';
  const facilityAsset = getImageAssetById('img-icu-facilities');

  const facilityItems = [
    {
      key: 'beds',
      icon: BedDouble,
      label: isTelugu
        ? `${HOSPITAL_CONFIG.capacity.totalHospitalBeds.value} ఆసుపత్రి పడకలు`
        : `${HOSPITAL_CONFIG.capacity.totalHospitalBeds.value} Hospital Beds`,
      detail: isTelugu
        ? 'ఇన్‌పేషెంట్ సంరక్షణ పడకలు (తాత్కాలిక సమాచారం)'
        : 'Listed inpatient bed capacity (provisional)',
    },
    {
      key: 'icu',
      icon: HeartPulse,
      label: isTelugu
        ? `${HOSPITAL_CONFIG.capacity.icuBeds.value} ఐసీయూ పడకలు`
        : `${HOSPITAL_CONFIG.capacity.icuBeds.value} ICU Beds`,
      detail: isTelugu
        ? 'ఇంటెన్సివ్ కేర్ యూనిట్ సామర్థ్యం (తాత్కాలిక సమాచారం)'
        : 'Listed intensive care beds (provisional)',
    },
    {
      key: 'pharmacy',
      icon: Pill,
      label: isTelugu ? 'ఫార్మసీ సేవలు' : 'Pharmacy',
      detail: isTelugu
        ? 'ఆసుపత్రి ప్రాంగణంలో మందుల విభాగం'
        : 'On-campus medicine dispensing for patients',
    },
    {
      key: 'xray',
      icon: Scan,
      label: isTelugu ? 'ఎక్స్-రే సేవలు' : 'X-ray Services',
      detail: isTelugu
        ? 'ప్రాంగణంలో ఎక్స్-రే పరీక్షా సదుపాయం'
        : 'On-site diagnostic radiographic imaging',
    },
    {
      key: 'emergency',
      icon: ShieldAlert,
      label: isTelugu ? 'అత్యవసర సహాయ సమాచారం' : 'Urgent Assistance & Emergency Info',
      detail: isTelugu
        ? `ప్రాణాపాయ స్థితిలో 112 కు కాల్ చేయండి · సాధారణ ఆసుపత్రి ఫోన్: ${HOSPITAL_CONFIG.contact.primaryDisplay}`
        : `Call 112 in life-threatening emergencies · General contact: ${HOSPITAL_CONFIG.contact.primaryDisplay}`,
    },
  ];

  return (
    <section
      id="hospital-facilities"
      aria-labelledby="facilities-heading"
      className="border-b border-border-hairline bg-clinical-white py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <ImageLedFeature
          media={
            facilityAsset ? (
              <FacilityImage
                asset={facilityAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 52vw"
              />
            ) : null
          }
          content={
            <div className="flex flex-col gap-5">
              <SectionHeading
                headingId="facilities-heading"
                eyebrow={HOMEPAGE_COPY.facilities.eyebrow[locale]}
                title={HOMEPAGE_COPY.facilities.heading[locale]}
                subtitle={HOMEPAGE_COPY.facilities.subtitle[locale]}
              />

              <ul className="divide-y divide-border-hairline border-y border-border-hairline">
                {facilityItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.key} className="flex items-start gap-3.5 py-3.5">
                      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-heading text-body font-semibold text-navy-brand">
                          {item.label}
                        </p>
                        <p className="text-body-sm text-ink-secondary">{item.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-1">
                <NavigationAction
                  routeKey="facilities"
                  href="/facilities"
                  label={
                    isTelugu
                      ? 'ఆసుపత్రి సౌకర్యాలను చూడండి'
                      : 'Explore Hospital Facilities'
                  }
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  <span>
                    {isTelugu
                      ? 'ఆసుపత్రి సౌకర్యాలను చూడండి'
                      : 'Explore Hospital Facilities'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </NavigationAction>
              </div>
            </div>
          }
        />
      </Container>
    </section>
  );
}
