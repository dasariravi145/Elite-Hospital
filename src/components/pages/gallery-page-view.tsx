'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Expand, MapPin, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  filterGalleryAssetsByCategory,
  getApprovedGalleryAssets,
  getPopulatedGalleryCategories,
  type GalleryFilterKey,
} from '@/content/gallery';
import { GALLERY_PAGE_CONTENT } from '@/content/pages';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import type { HospitalImageAsset } from '@/types/hospital';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { AccessibleGalleryDialog } from '@/components/medical/image-gallery';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { FilterControls } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';

export interface EditorialGalleryViewProps {
  /**
   * Optional registry override for deterministic verification in unit tests.
   * All provided entries still pass strict `getApprovedGalleryAssets` privacy,
   * consent, and authenticity filtering.
   */
  assets?: ReadonlyArray<HospitalImageAsset>;
}

export function EditorialGalleryView({ assets }: EditorialGalleryViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const approvedAssets = useMemo(
    () => getApprovedGalleryAssets(assets),
    [assets],
  );
  const populatedCategories = useMemo(
    () => getPopulatedGalleryCategories(approvedAssets),
    [approvedAssets],
  );

  const [selectedCategory, setSelectedCategory] = useState<GalleryFilterKey>('all');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const filteredAssets = useMemo(
    () => filterGalleryAssetsByCategory(approvedAssets, selectedCategory),
    [approvedAssets, selectedCategory],
  );

  const featuredAsset = filteredAssets[0];
  const remainingAssets = filteredAssets.slice(1);

  return (
    <>
      {/* 01: Editorial Gallery Introduction */}
      <section
        aria-labelledby="gallery-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-12 pt-6 sm:pb-16 sm:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              {
                label: isTelugu ? 'హోమ్' : 'Home',
                href: '/',
                isImplemented: true,
              },
              {
                label: GALLERY_PAGE_CONTENT.breadcrumbLabel[locale],
                href: '/gallery',
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading space-y-4">
            <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
              <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
              <span>{GALLERY_PAGE_CONTENT.hero.eyebrow[locale]}</span>
            </div>

            <h1
              id="gallery-page-heading"
              className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
            >
              {GALLERY_PAGE_CONTENT.hero.headline[locale]}
            </h1>

            <p className="text-body-lg text-ink-secondary">
              {GALLERY_PAGE_CONTENT.hero.summary[locale]}
            </p>

            <p className="text-caption text-ink-muted">
              {GALLERY_PAGE_CONTENT.hero.authenticityNote[locale]}
            </p>
          </div>
        </Container>
      </section>

      {/* 02–06: Approved Architectural Photo Gallery OR Honest Empty State */}
      <EditorialSection surface="white">
        {approvedAssets.length === 0 ? (
          <ClinicalInfoFrame
            tone="ivory"
            headingAs="h2"
            eyebrow={isTelugu ? 'గ్యాలరీ స్థితి' : 'CURATED HOSPITAL PHOTOGRAPHY'}
            title={GALLERY_PAGE_CONTENT.emptyState.title[locale]}
          >
            <div className="space-y-6">
              <SignatureEditorialLine width="sm" />

              <p className="max-w-reading text-body text-ink-secondary">
                {GALLERY_PAGE_CONTENT.emptyState.description[locale]}
              </p>

              <div className="grid grid-cols-1 gap-6 border-t border-border-hairline pt-6 md:grid-cols-2">
                <div className="space-y-2 text-body-sm text-ink-secondary">
                  <p className="flex items-start gap-2 font-medium text-navy-brand">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{HOSPITAL_CONFIG.address.formatted[locale]}</span>
                  </p>
                  {HOSPITAL_CONFIG.address.plusCodeVerified &&
                    HOSPITAL_CONFIG.address.plusCode && (
                      <p className="pl-6 text-caption text-ink-muted">
                        Plus Code: {HOSPITAL_CONFIG.address.plusCode}
                      </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.address.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>{dict.common.getDirections}</span>
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 border-t border-border-hairline pt-5 text-body-sm font-semibold">
                <Link
                  href="/about"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-emerald-brand hover:underline"
                >
                  <span>
                    {isTelugu ? 'ఎలైట్ హాస్పిటల్ గురించి' : 'About Elite Hospital'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/facilities"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-emerald-brand hover:underline"
                >
                  <span>
                    {isTelugu ? 'ఆసుపత్రి సౌకర్యాలు' : 'Hospital Facilities'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </ClinicalInfoFrame>
        ) : (
          <div className="space-y-10">
            {/* Only populated categories are displayed */}
            {populatedCategories.length > 1 && (
              <FilterControls
                label={isTelugu ? 'చిత్ర వర్గాలు' : 'Photo categories'}
                selectedValue={selectedCategory}
                onChange={(nextValue) => {
                  setSelectedCategory(nextValue as GalleryFilterKey);
                  setViewerIndex(null);
                }}
                options={populatedCategories.map((cat) => ({
                  value: cat.key,
                  label: cat.label[locale],
                  count: cat.count,
                }))}
              />
            )}

            {/* 02: Featured Authentic Hospital Photograph */}
            {featuredAsset && (
              <article className="grid grid-cols-1 items-center gap-8 border-b border-border-hairline pb-10 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <MedicalImage
                    asset={featuredAsset}
                    locale={locale}
                    showCaption
                    sizes="(max-width: 1024px) 100vw, 66vw"
                  />
                </div>
                <div className="space-y-4 lg:col-span-4">
                  <SignatureEditorialLine width="sm" />
                  <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                    {featuredAsset.title[locale]}
                  </h2>
                  {featuredAsset.caption && (
                    <p className="text-body-sm text-ink-secondary">
                      {featuredAsset.caption[locale]}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewerIndex(0)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                  >
                    <Expand className="h-4 w-4" aria-hidden="true" />
                    <span>{isTelugu ? 'చిత్రాన్ని పెద్దదిగా చూడండి' : 'View larger photo'}</span>
                  </button>
                </div>
              </article>
            )}

            {/* 04: Editorial Mixed-Ratio Grid (Logical DOM Order) */}
            {remainingAssets.length > 0 && (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
                {remainingAssets.map((asset, offsetIndex) => {
                  const globalIndex = offsetIndex + 1;
                  const isWide = offsetIndex % 3 === 0;
                  return (
                    <article
                      key={asset.id}
                      className={cn(
                        'flex flex-col gap-3',
                        isWide ? 'md:col-span-7' : 'md:col-span-5',
                      )}
                    >
                      <MedicalImage
                        asset={asset}
                        locale={locale}
                        showCaption
                        sizes={
                          isWide
                            ? '(max-width: 768px) 100vw, 58vw'
                            : '(max-width: 768px) 100vw, 42vw'
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setViewerIndex(globalIndex)}
                        className="inline-flex min-h-[44px] items-center justify-between gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-medium text-navy-brand hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                      >
                        <span className="truncate">{asset.title[locale]}</span>
                        <Expand className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}

            <AccessibleGalleryDialog
              assets={filteredAssets}
              activeIndex={viewerIndex}
              onClose={() => setViewerIndex(null)}
              onSelectIndex={setViewerIndex}
              locale={locale}
            />
          </div>
        )}
      </EditorialSection>

      {/* 07 & 08: Visit Information & Signature Consultation CTA */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="space-y-5 lg:col-span-6">
            <SectionHeading
              title={
                isTelugu
                  ? 'మీ సందర్శనను ప్రణాళిక చేసుకోండి'
                  : 'Arrange your visit to Elite Hospital'
              }
              subtitle={
                isTelugu
                  ? 'వైద్య సంప్రదింపు లేదా ఆసుపత్రి వివరాల కోసం మా రిసెప్షన్‌ను సంప్రదించండి.'
                  : 'Contact reception for OPD consultation assistance or directions to our Tirupati campus.'
              }
            />
            <ConsultationCta variant="primary" showReceptionPhone />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
