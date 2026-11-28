'use client';

import { ArrowRight } from 'lucide-react';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { listPublishedTreatments } from '@/services/treatment-service';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalImage } from '@/components/medical/medical-image';
import { Container } from '@/components/ui/container';
import { SignatureEditorialLine } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 08: Typography-led treatment directory preview listing the 8 supplied
 * procedures from the central published repository without unsupported technique claims.
 */
export function TreatmentDirectoryPreview() {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';
  const listedProcedures = listPublishedTreatments();
  const previewAsset = getImageAssetById('img-treatment-joint-care');
  const hasPreviewImage = Boolean(previewAsset && isImageAssetRenderable(previewAsset));

  return (
    <section
      id="treatments-directory"
      aria-labelledby="treatments-heading"
      className="border-b border-border-hairline bg-ivory-brand py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <SectionHeading
              headingId="treatments-heading"
              eyebrow={HOMEPAGE_COPY.treatments.eyebrow[locale]}
              title={HOMEPAGE_COPY.treatments.heading[locale]}
              subtitle={HOMEPAGE_COPY.treatments.subtitle[locale]}
            />

            <SignatureEditorialLine width="sm" className="my-5" />

            <p className="text-caption leading-relaxed text-ink-muted">
              {HOMEPAGE_COPY.treatments.clinicalNote[locale]}
            </p>

            <div className="mt-6">
              <NavigationAction
                routeKey="treatments"
                href="/treatments"
                label={isTelugu ? 'చికిత్సలను చూడండి' : 'Explore Treatments'}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
              >
                <span>{isTelugu ? 'చికిత్సలను చూడండి' : 'Explore Treatments'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </NavigationAction>
            </div>

            {hasPreviewImage && previewAsset && (
              <div className="mt-7">
                <MedicalImage
                  asset={previewAsset}
                  locale={locale}
                  sizes="(max-width: 1024px) 100vw, 34vw"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-8">
            <ul className="grid grid-cols-1 gap-x-10 border-t border-border-hairline sm:grid-cols-2">
              {listedProcedures.map((procedure) => (
                <li
                  key={procedure.slug}
                  className="border-b border-border-hairline py-5"
                >
                  <NavigationAction
                    routeKey="treatmentDetail"
                    href={`/treatments/${procedure.slug}`}
                    label={procedure.name[locale]}
                    className="group block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-heading text-title-sm font-semibold text-navy-brand group-hover:text-emerald-brand">
                        {procedure.name[locale]}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-1.5 block text-body-sm text-ink-secondary">
                      {procedure.shortDescription[locale]}
                    </span>
                  </NavigationAction>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
