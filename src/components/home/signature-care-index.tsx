'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  HOMEPAGE_COPY,
  HOMEPAGE_SPECIALITY_SHORT_DESCRIPTIONS,
} from '@/content/homepage';
import { getImageAssetByCategory } from '@/content/images';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import type { ImageCategory, SpecialitySlug } from '@/types/hospital';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalImage } from '@/components/medical/medical-image';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { Container } from '@/components/ui/container';
import { SignatureEditorialLine } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

const SLUG_TO_IMAGE_CATEGORY: Record<SpecialitySlug, ImageCategory> = {
  orthopaedics: 'orthopaedics',
  'gynaecology-and-obstetrics': 'gynaecology',
  'general-medicine': 'general_medicine',
  dermatology: 'dermatology',
  endocrinology: 'endocrinology',
  physiotherapy: 'physiotherapy',
  psychiatry: 'psychiatry',
  rheumatology: 'rheumatology',
};

/**
 * Section 05: Signature Care Index for all 8 supplied medical specialities.
 * Features keyboard-accessible selection, zero auto-cycling, stable panel height,
 * and mobile-discoverable expandable/selectable presentation.
 */
export function SignatureCareIndex() {
  const { locale, dict } = useLanguage();
  const [selectedSlug, setSelectedSlug] = useState<SpecialitySlug>('orthopaedics');
  const itemButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedSpeciality =
    SPECIALITIES_REGISTRY.find((s) => s.slug === selectedSlug) ??
    SPECIALITIES_REGISTRY[0];
  const selectedAsset = selectedSpeciality
    ? getImageAssetByCategory(SLUG_TO_IMAGE_CATEGORY[selectedSpeciality.slug])
    : undefined;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = SPECIALITIES_REGISTRY.length;
    if (count === 0) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = SPECIALITIES_REGISTRY[nextIndex];
      if (target) {
        setSelectedSlug(target.slug);
        itemButtonRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <section
      id="specialities-care-index"
      aria-labelledby="specialities-index-heading"
      className="border-b border-border-hairline bg-clinical-white py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <SectionHeading
          headingId="specialities-index-heading"
          eyebrow={HOMEPAGE_COPY.specialitiesIndex.eyebrow[locale]}
          title={HOMEPAGE_COPY.specialitiesIndex.heading[locale]}
          subtitle={HOMEPAGE_COPY.specialitiesIndex.subtitle[locale]}
          actions={
            <NavigationAction
              routeKey="specialities"
              href="/specialities"
              label={dict.navigation.viewAllSpecialities}
              className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
            >
              <span>{dict.navigation.viewAllSpecialities}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </NavigationAction>
          }
        />

        <p className="mt-3 text-caption text-ink-muted">
          {HOMEPAGE_COPY.specialitiesIndex.orderDisclaimer[locale]}
        </p>

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left numbered navigation index */}
          <div className="lg:col-span-5">
            <ul
              role="listbox"
              aria-label={
                locale === 'te' ? 'వైద్య విభాగాల జాబితా' : 'Medical specialities list'
              }
              className="divide-y divide-border-hairline border-y border-border-hairline"
            >
              {SPECIALITIES_REGISTRY.map((speciality, index) => {
                const isSelected = speciality.slug === selectedSlug;

                return (
                  <li key={speciality.slug} role="presentation">
                    <button
                      ref={(el) => {
                        itemButtonRefs.current[index] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => setSelectedSlug(speciality.slug)}
                      onKeyDown={(event) => handleKeyDown(event, index)}
                      className={cn(
                        'flex min-h-[58px] w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                        isSelected
                          ? 'bg-sage-brand/70 text-emerald-brand'
                          : 'hover:bg-ivory-elevated text-navy-brand',
                      )}
                    >
                      <span className="flex items-center gap-3.5">
                        <span
                          className={cn(
                            'font-heading text-body-sm font-semibold tabular-nums',
                            isSelected ? 'text-emerald-brand' : 'text-gold-ink',
                          )}
                        >
                          {speciality.order.toString().padStart(2, '0')}
                        </span>
                        <span className="font-heading text-body font-semibold">
                          {speciality.name[locale]}
                        </span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        <SpecialityIcon
                          slug={speciality.slug}
                          className={cn(
                            'h-4 w-4',
                            isSelected ? 'text-emerald-brand' : 'text-ink-muted',
                          )}
                        />
                        {isSelected && (
                          <span
                            className="h-2 w-2 rounded-full bg-gold-brand"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right active speciality preview panel (stable layout geometry) */}
          <div className="lg:col-span-7">
            {selectedSpeciality && (
              <div
                aria-live="polite"
                className="rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:p-8"
              >
                {selectedAsset && (
                  <MedicalImage
                    asset={selectedAsset}
                    locale={locale}
                    sizes="(max-width: 1024px) 100vw, 48vw"
                  />
                )}

                <div className="mt-6 flex flex-col gap-4">
                  <SignatureEditorialLine width="sm" />

                  <div className="flex items-center gap-3">
                    <span className="font-heading text-body-sm font-semibold text-gold-ink">
                      {selectedSpeciality.order.toString().padStart(2, '0')}
                    </span>
                    <h3 className="font-heading text-title-md font-semibold text-navy-brand">
                      {selectedSpeciality.name[locale]}
                    </h3>
                  </div>

                  <p className="text-body text-ink-secondary">
                    {HOMEPAGE_SPECIALITY_SHORT_DESCRIPTIONS[selectedSpeciality.slug][locale]}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <NavigationAction
                      routeKey="specialityDetail"
                      href={`/specialities/${selectedSpeciality.slug}`}
                      label={selectedSpeciality.name[locale]}
                      className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
                    >
                      <span>
                        {locale === 'te' ? 'విభాగాన్ని చూడండి' : 'Explore Speciality'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </NavigationAction>
                  </div>

                  <ConsultationCta
                    variant="primary"
                    showReceptionPhone
                    className="pt-1"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
