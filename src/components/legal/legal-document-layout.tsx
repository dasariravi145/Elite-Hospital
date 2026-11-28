'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, FileText, Phone, ShieldCheck } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  CONSENT_COOKIE_CATEGORIES,
  DEFAULT_CONSENT_PREFERENCES,
  isLegalDocumentApprovedForProduction,
} from '@/features/public/publication-policies';
import { useLanguage } from '@/hooks/use-language';
import type { ConsentPreferencesState, LegalDocumentRecord } from '@/types/public-pages';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface LegalDocumentLayoutProps {
  document: LegalDocumentRecord;
  breadcrumbPath: string;
  breadcrumbLabelKey: 'privacyPolicy' | 'termsConditions' | 'accessibility';
  showConsentPreview?: boolean;
}

export function LegalDocumentLayout({
  document,
  breadcrumbPath,
  breadcrumbLabelKey,
  showConsentPreview = false,
}: LegalDocumentLayoutProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const isApproved = isLegalDocumentApprovedForProduction(document);

  const [consentState, setConsentState] = useState<ConsentPreferencesState>(
    DEFAULT_CONSENT_PREFERENCES,
  );

  const eyebrowLabel =
    document.documentType === 'privacy-policy'
      ? isTelugu
        ? 'గోప్యతా విధానం'
        : 'PRIVACY & DATA PROTECTION'
      : document.documentType === 'terms-and-conditions'
        ? isTelugu
          ? 'నిబంధనలు మరియు షరతులు'
          : 'TERMS OF WEBSITE USE'
        : isTelugu
          ? 'వెబ్‌సైట్ యాక్సెసిబిలిటీ'
          : 'ACCESSIBILITY COMMITMENT';

  const resolvedBreadcrumbKey =
    breadcrumbLabelKey === 'termsConditions' ? 'termsAndConditions' : breadcrumbLabelKey;

  return (
    <>
      <section
        aria-labelledby="legal-document-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-14 pt-6 sm:pb-20 sm:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages[resolvedBreadcrumbKey],
                href: breadcrumbPath,
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading space-y-5">
            <EditorialReveal>
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>{eyebrowLabel}</span>
                </div>

                <h1
                  id="legal-document-heading"
                  className="font-heading text-display font-semibold tracking-tight text-navy-brand"
                >
                  {document.title[locale]}
                </h1>

                <p className="text-body-lg text-ink-secondary">{document.subtitle[locale]}</p>

                <div className="flex flex-wrap items-center gap-3 text-caption text-ink-muted">
                  <VerificationBadge
                    status={isApproved ? 'verified' : 'provisional'}
                    provisionalLabel={
                      isTelugu ? 'ఆమోదం పెండింగ్ · ముసాయిదా' : 'Draft Pending Approval'
                    }
                    verifiedLabel={dict.common.verifiedBadge}
                  />
                  <span>{`${isTelugu ? 'వెర్షన్: ' : 'Version: '}${document.version}`}</span>
                  <span>{`${isTelugu ? 'నవీకరణ: ' : 'Updated: '}${document.updatedAt}`}</span>
                  <span>
                    {document.effectiveDate
                      ? `${isTelugu ? 'అమలు తేదీ: ' : 'Effective: '}${document.effectiveDate}`
                      : isTelugu
                        ? 'అమలు తేదీ: ఇంకా ఖరారు కాలేదు'
                        : 'Effective date: Pending management sign-off'}
                  </span>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <aside className="space-y-6 lg:col-span-4">
            <nav
              aria-label={isTelugu ? 'పత్రం విభాగాలు' : 'Document sections'}
              className="rounded-panel border border-border-hairline bg-ivory-brand p-5"
            >
              <p className="text-caption font-semibold uppercase tracking-wider text-gold-ink">
                {isTelugu ? 'విషయ సూచిక' : 'Contents'}
              </p>
              <ol className="mt-3 space-y-2 text-body-sm">
                {document.sections.map((section) => (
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

            {document.draftStatus === 'draft' && (
              <ClinicalInfoFrame tone="ivory">
                <div className="flex items-start gap-2.5 text-body-sm text-ink-secondary">
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <p className="font-semibold text-navy-brand">
                      {isTelugu ? 'సమీక్షలో ఉన్న ముసాయిదా పత్రం' : 'Draft Document Notice'}
                    </p>
                    <p className="text-caption leading-relaxed">
                      {isTelugu
                        ? 'ఈ పత్రం ఆసుపత్రి యాజమాన్యం మరియు న్యాయ సమీక్షకు లోబడి ఉంది. అధికారికంగా ఆమోదించబడే వరకు ఇది సూచిక శోధన నుండి మినహాయించబడుతుంది.'
                        : 'This draft document awaits formal legal and Elite Hospital management approval before production publication and indexing.'}
                    </p>
                  </div>
                </div>
              </ClinicalInfoFrame>
            )}
          </aside>

          <div className="space-y-10 lg:col-span-8">
            <div className="space-y-8">
              {document.sections.map((section) => (
                <section key={section.id} id={section.id} className="space-y-3">
                  <h2 className="flex items-start gap-2 font-heading text-heading-md font-semibold text-navy-brand">
                    <FileText
                      className="mt-1 h-5 w-5 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{section.heading[locale]}</span>
                  </h2>
                  {section.paragraphs.map((paragraph, pIndex) => (
                    <p
                      key={pIndex}
                      className="text-body-md leading-relaxed text-ink-secondary"
                    >
                      {paragraph[locale]}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc space-y-2 pl-5 text-body-sm text-ink-secondary">
                      {section.bullets.map((bullet, bIndex) => (
                        <li key={bIndex}>{bullet[locale]}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            {showConsentPreview && (
              <section
                aria-labelledby="consent-preferences-heading"
                className="rounded-panel border border-border-hairline bg-ivory-brand p-6"
              >
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h2
                      id="consent-preferences-heading"
                      className="font-heading text-title-sm font-semibold text-navy-brand"
                    >
                      {isTelugu
                        ? 'కుకీలు మరియు గోప్యతా నియంత్రణ స్థితి'
                        : 'Cookie & Consent Architecture Status'}
                    </h2>
                    <p className="text-body-sm text-ink-secondary">
                      {isTelugu
                        ? 'ప్రస్తుత విడుదలలో ఐచ్ఛిక ట్రాకింగ్ లేదా అనలిటిక్స్ కుకీలు ఏవీ లోడ్ చేయబడవు. ఏ ఐచ్ఛిక వర్గం ముందే ఎంచుకోబడదు.'
                        : 'Optional analytics and preference cookies remain disabled by default and inactive in this release. Public browsing and emergency pages never require cookie consent.'}
                    </p>
                  </div>
                </div>

                <ul className="mt-5 space-y-4">
                  {CONSENT_COOKIE_CATEGORIES.map((category) => {
                    const isChecked =
                      category.key === 'essential'
                        ? true
                        : category.key === 'preferences'
                          ? consentState.preferences
                          : false;

                    return (
                      <li
                        key={category.key}
                        className="flex flex-col gap-2 rounded-editorial border border-border-hairline bg-clinical-white p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-body-sm font-semibold text-navy-brand">
                              {category.label[locale]}
                            </span>
                            {category.required ? (
                              <span className="inline-flex items-center gap-1 rounded-pill bg-sage-brand/50 px-2.5 py-0.5 text-caption font-semibold text-emerald-brand">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                <span>{isTelugu ? 'అత్యవసరం' : 'Required'}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-pill bg-ivory-elevated px-2.5 py-0.5 text-caption font-medium text-ink-muted">
                                {category.activeInCurrentPhase
                                  ? isTelugu
                                    ? 'ఐచ్ఛికం'
                                    : 'Optional'
                                  : isTelugu
                                    ? 'ప్రస్తుతం నిష్క్రియం'
                                    : 'Inactive in current phase'}
                              </span>
                            )}
                          </div>
                          <p className="text-caption text-ink-secondary">
                            {category.description[locale]}
                          </p>
                        </div>

                        <label className="inline-flex shrink-0 items-center gap-2 text-caption font-semibold text-navy-brand">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={category.required || !category.activeInCurrentPhase}
                            onChange={(event) => {
                              if (category.key === 'preferences') {
                                setConsentState((prev) => ({
                                  ...prev,
                                  preferences: event.target.checked,
                                  updatedAt: new Date().toISOString(),
                                }));
                              }
                            }}
                            className="h-4 w-4 accent-emerald-brand"
                          />
                          <span>
                            {isChecked
                              ? isTelugu
                                ? 'సక్రియం'
                                : 'Enabled'
                              : isTelugu
                                ? 'నిలిపివేయబడింది'
                                : 'Off'}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SignatureEditorialLine />
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              headingId="legal-contact-heading"
              eyebrow={isTelugu ? 'ఆసుపత్రి సంప్రదింపు' : 'Enquiries & Feedback'}
              title={
                isTelugu
                  ? 'సందేహాల కోసం ఎలైట్ హాస్పిటల్ రిసెప్షన్‌ను సంప్రదించండి'
                  : 'Questions about privacy, terms or accessibility'
              }
            />
            <div className="flex flex-wrap gap-3">
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
              </a>
              <Link
                href="/contact"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{dict.publicPages.contact}</span>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
