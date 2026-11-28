'use client';

import Link from 'next/link';
import { ArrowLeft, Calendar, Clock, FileCheck2, ShieldAlert, UserCheck } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { getSpecialityBySlug } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import {
  buildHealthArticleStructuredData,
  serializeStructuredDataJsonLd,
} from '@/lib/seo/structured-data';
import type { HealthArticlePublicDTO } from '@/types/public-pages';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface HealthArticleDetailViewProps {
  article: HealthArticlePublicDTO;
  relatedArticles?: ReadonlyArray<HealthArticlePublicDTO>;
}

export function HealthArticleDetailView({
  article,
  relatedArticles = [],
}: HealthArticleDetailViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const articleSchema = buildHealthArticleStructuredData(article);
  const featuredAsset = article.featuredImageAssetId
    ? getImageAssetById(article.featuredImageAssetId)
    : undefined;
  const showFeaturedImage =
    featuredAsset !== undefined && isImageAssetRenderable(featuredAsset);

  return (
    <>
      {articleSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(articleSchema),
          }}
        />
      )}

      <section
        aria-labelledby="health-article-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.healthLibrary,
                href: '/health-library',
                isImplemented: true,
              },
              {
                label: article.title[locale],
                href: `/health-library/${article.slug}`,
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading space-y-6">
            <Link
              href="/health-library"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{dict.publicPages.healthLibrary}</span>
            </Link>

            <h1
              id="health-article-heading"
              className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
            >
              {article.title[locale]}
            </h1>

            <p className="text-body-lg text-ink-secondary">
              {article.shortDescription[locale]}
            </p>

            {/* Clear separation between authoring attribution and medical review */}
            <div className="grid grid-cols-1 gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 text-body-sm">
                <UserCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                    {isTelugu ? 'రచయిత వివరాలు' : 'Editorial Author'}
                  </p>
                  <p className="font-medium text-navy-brand">
                    {article.authorDisplayName ?? HOSPITAL_CONFIG.brandName}
                  </p>
                  {article.authorRole && (
                    <p className="text-caption text-ink-secondary">{article.authorRole}</p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-body-sm">
                <FileCheck2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                    {isTelugu ? 'క్లినికల్ సమీక్ష' : 'Medical Review'}
                  </p>
                  <p className="font-medium text-navy-brand">
                    {article.medicalReviewerPublicName ??
                      (isTelugu ? 'ఆమోదించబడిన వైద్య సమీక్షకుడు' : 'Qualified Clinical Reviewer')}
                  </p>
                  {article.lastMedicallyReviewedAt && (
                    <p className="inline-flex items-center gap-1 text-caption text-ink-secondary">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {`${isTelugu ? 'సమీక్ష తేదీ: ' : 'Reviewed: '}${article.lastMedicallyReviewedAt}`}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-caption text-ink-muted sm:col-span-2">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {`${article.estimatedReadingMinutes} ${isTelugu ? 'నిమిషాల పఠన సమయం' : 'min reading time'}`}
                </span>
              </div>
            </div>
          </div>

          {showFeaturedImage && featuredAsset && (
            <div className="mt-8 max-w-reading">
              <MedicalImage
                asset={featuredAsset}
                locale={locale}
                className="rounded-panel"
              />
            </div>
          )}
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <aside className="space-y-6 lg:col-span-4">
            {article.sections.length > 0 && (
              <nav
                aria-label={isTelugu ? 'వ్యాస విభాగాలు' : 'Article table of contents'}
                className="rounded-panel border border-border-hairline bg-ivory-brand p-5"
              >
                <p className="text-caption font-semibold uppercase tracking-wider text-gold-ink">
                  {isTelugu ? 'ఈ కథనంలో' : 'In This Article'}
                </p>
                <ol className="mt-3 space-y-2 text-body-sm">
                  {article.sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="text-navy-brand hover:text-emerald-brand hover:underline"
                      >
                        {section.heading[locale]}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            <ClinicalInfoFrame tone="ivory">
              <div className="flex items-start gap-2.5 text-body-sm text-ink-secondary">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <p>
                  {isTelugu
                    ? 'ఈ సమాచారం సాధారణ ఆరోగ్య అవగాహన కోసం మాత్రమే. ఇది వ్యక్తిగత వైద్య పరీక్షకు ప్రత్యామ్నాయం కాదు.'
                    : 'This article is for general patient awareness only. It does not constitute a diagnosis or replace consultation with a qualified doctor.'}
                </p>
              </div>
            </ClinicalInfoFrame>
          </aside>

          <article className="space-y-10 lg:col-span-8">
            {article.sections.map((section) => (
              <section key={section.id} id={section.id} className="space-y-4">
                <h2 className="font-heading text-heading-md font-semibold text-navy-brand">
                  {section.heading[locale]}
                </h2>
                {section.paragraphs.map((paragraph, pIndex) => (
                  <p key={pIndex} className="text-body-md leading-relaxed text-ink-secondary">
                    {paragraph[locale]}
                  </p>
                ))}
                {section.bulletPoints && section.bulletPoints.length > 0 && (
                  <ul className="list-disc space-y-2 pl-5 text-body-sm text-ink-secondary">
                    {section.bulletPoints.map((bullet, bIndex) => (
                      <li key={bIndex}>{bullet[locale]}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            {article.sourceReferences.length > 0 && (
              <div className="border-t border-border-hairline pt-6">
                <h3 className="text-body-sm font-semibold text-navy-brand">
                  {isTelugu ? 'వైద్య ఆధార సూచనలు' : 'Source References'}
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-ink-muted">
                  {article.sourceReferences.map((source, index) => (
                    <li key={index}>{source}</li>
                  ))}
                </ul>
              </div>
            )}

            {article.relatedSpecialitySlugs.length > 0 && (
              <div className="border-t border-border-hairline pt-6">
                <h3 className="text-body-sm font-semibold text-navy-brand">
                  {isTelugu ? 'సంబంధిత వైద్య విభాగాలు' : 'Related Hospital Specialities'}
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {article.relatedSpecialitySlugs.map((slug) => {
                    const speciality = getSpecialityBySlug(slug);
                    if (!speciality) {
                      return null;
                    }
                    return (
                      <Link
                        key={slug}
                        href={`/specialities/${slug}`}
                        className="inline-flex min-h-[40px] items-center rounded-pill border border-border-hairline bg-ivory-brand px-4 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                      >
                        {speciality.name[locale]}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </article>
        </div>
      </EditorialSection>

      {relatedArticles.length > 0 && (
        <EditorialSection surface="ivory" withTopDivider>
          <SectionHeading
            headingId="related-articles-heading"
            eyebrow={isTelugu ? 'మరింత చదవండి' : 'Further Reading'}
            title={isTelugu ? 'సంబంధిత ఆరోగ్య వ్యాసాలు' : 'Related Health Articles'}
          />
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {relatedArticles.map((item) => (
              <Link
                key={item.id}
                href={`/health-library/${item.slug}`}
                className="block rounded-panel border border-border-hairline bg-clinical-white p-6 hover:border-emerald-brand"
              >
                <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                  {item.title[locale]}
                </h3>
                <p className="mt-2 text-body-sm text-ink-secondary">
                  {item.shortDescription[locale]}
                </p>
              </Link>
            ))}
          </div>
        </EditorialSection>
      )}

      <EditorialSection surface="ivory" withTopDivider>
        <SignatureEditorialLine />
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              headingId="article-consult-heading"
              eyebrow={isTelugu ? 'ఆసుపత్రి సంప్రదింపు' : 'Hospital Consultation'}
              title={
                isTelugu
                  ? 'వైద్య నిపుణుల సంప్రదింపు కోసం అడగండి'
                  : 'Need an evaluation with a hospital doctor?'
              }
            />
            <ConsultationCta variant="contextual" contextLabel={article.title[locale]} />
          </div>
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
