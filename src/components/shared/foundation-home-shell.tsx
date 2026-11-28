'use client';

import { MapPin, Phone, Stethoscope } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetByCategory } from '@/content/images';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import {
  LISTED_PROCEDURES,
  LISTED_SUPPORT_SERVICES,
} from '@/content/treatments';
import { useLanguage } from '@/hooks/use-language';
import { AppointmentFoundationNotice } from '@/components/appointments/appointment-foundation-notice';
import { AssistantSafetyNotice } from '@/components/chatbot/assistant-disclaimer';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { OpdScheduleBlock } from '@/components/medical/opd-schedule-block';
import { EmergencyBanner } from '@/components/shared/emergency-banner';
import { HospitalImage } from '@/components/shared/hospital-image';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { VerificationBadge } from '@/components/ui/badge';
import { EmergencyCallButton } from '@/components/ui/button';
import { Container, EditorialGrid, Section } from '@/components/ui/container';
import { EditorialStatement, SectionHeading } from '@/components/ui/section-heading';

/**
 * Prompt 01 Foundational Shell for `/`.
 * Demonstrates the Elite Signature Care design tokens, bilingual typography,
 * provisional data disclosure, and verified architecture without implementing
 * the complete homepage or exposing unfinished features prematurely.
 */
export function FoundationHomeShell() {
  const { locale, dict } = useLanguage();
  const exteriorAsset = getImageAssetByCategory('hospital_exterior');

  return (
    <>
      <Section surface="ivory" className="border-b border-border-hairline">
        <Container>
          <EditorialGrid ratio="7-5" className="items-center">
            <EditorialReveal>
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center gap-3">
                  <VerificationBadge
                    status="provisional"
                    provisionalLabel={dict.common.provisionalBadge}
                    verifiedLabel={dict.common.verifiedBadge}
                  />
                </div>

                <SectionHeading
                  as="h1"
                  eyebrow={dict.foundationNotice.eyebrow}
                  title={`${HOSPITAL_CONFIG.brandName}, Tirupati`}
                  subtitle={dict.foundationNotice.summary}
                />

                <EditorialStatement
                  quote={HOSPITAL_CONFIG.tagline[locale]}
                  attribution={
                    locale === 'te'
                      ? `${HOSPITAL_CONFIG.teluguName} · తిరుపతి`
                      : `${HOSPITAL_CONFIG.brandName} · ${HOSPITAL_CONFIG.address.locality}, ${HOSPITAL_CONFIG.address.city}`
                  }
                />

                <p className="max-w-reading text-body-sm text-ink-muted">
                  {dict.foundationNotice.statusNote}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-editorial bg-emerald-brand px-7 py-3.5 text-body font-semibold text-clinical-white shadow-sm transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <EmergencyCallButton
                    size="lg"
                    label={locale === 'te' ? 'అత్యవసర సహాయం' : '24h Emergency'}
                    showNumber={false}
                  />
                </div>
              </div>
            </EditorialReveal>

            <EditorialReveal delay={0.08}>
              {exteriorAsset && <HospitalImage asset={exteriorAsset} locale={locale} />}
            </EditorialReveal>
          </EditorialGrid>
        </Container>
      </Section>

      <Section id="hospital-overview" surface="white" className="border-b border-border-hairline">
        <Container>
          <EditorialGrid ratio="5-7" className="items-start">
            <div>
              <SectionHeading
                eyebrow={locale === 'te' ? 'ఆసుపత్రి వివరాలు' : 'Supplied Hospital Profile'}
                title={
                  locale === 'te'
                    ? 'తిరుపతిలో ప్రాథమిక ఆసుపత్రి సమాచారం'
                    : 'Central Hospital Configuration'
                }
                subtitle={
                  locale === 'te'
                    ? 'ఆసుపత్రి యాజమాన్యం తుది నిర్ధారణ చేసే వరకు ఈ వివరాలు తాత్కాలికంగా గుర్తించబడ్డాయి.'
                    : 'Supplied facility details stored in our typed central configuration and marked provisional until confirmed by hospital management.'
                }
              />

              <div className="mt-6 flex items-start gap-3 text-body-sm text-ink-secondary">
                <MapPin
                  className="mt-1 h-4 w-4 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-navy-brand">
                    {HOSPITAL_CONFIG.address.formatted[locale]}
                  </p>
                  <p className="mt-1 text-caption text-ink-muted">
                    Plus Code: {HOSPITAL_CONFIG.address.plusCode}
                  </p>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 divide-y divide-border-hairline rounded-panel border border-border-hairline bg-ivory-elevated sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-6 sm:p-8">
                <dt className="text-caption font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  {locale === 'te' ? 'మొత్తం పడకలు (తాత్కాలికం)' : 'Hospital Beds (Provisional)'}
                </dt>
                <dd className="mt-2 font-heading text-display font-semibold text-emerald-brand">
                  {HOSPITAL_CONFIG.capacity.totalHospitalBeds.value}
                </dd>
              </div>
              <div className="p-6 sm:p-8">
                <dt className="text-caption font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  {locale === 'te' ? 'ఐసీయూ పడకలు (తాత్కాలికం)' : 'ICU Beds (Provisional)'}
                </dt>
                <dd className="mt-2 font-heading text-display font-semibold text-navy-brand">
                  {HOSPITAL_CONFIG.capacity.icuBeds.value}
                </dd>
              </div>
            </dl>
          </EditorialGrid>
        </Container>
      </Section>

      <Section
        id="specialities-registry"
        surface="ivory"
        className="border-b border-border-hairline"
      >
        <Container>
          <SectionHeading
            eyebrow={locale === 'te' ? 'వైద్య విభాగాలు' : 'Clinical Directory Foundation'}
            title={
              locale === 'te'
                ? 'జాబితా చేయబడిన వైద్య విభాగాలు & సేవలు'
                : 'Listed Medical Specialities & Procedures'
            }
            subtitle={
              locale === 'te'
                ? 'వైద్యుల పేర్లు మరియు సంప్రదింపు వేళలు యాజమాన్య ధృవీకరణ తర్వాత మాత్రమే ప్రచురించబడతాయి.'
                : 'Consultant names, qualifications, and consultation fees are intentionally omitted until verified records are supplied by hospital management.'
            }
          />

          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ol className="divide-y divide-border-hairline border-y border-border-hairline">
                {SPECIALITIES_REGISTRY.map((speciality) => (
                  <li key={speciality.slug} className="flex items-start gap-4 py-5">
                    <MedicalIconWrapper tone="sage">
                      <Stethoscope className="h-5 w-5" />
                    </MedicalIconWrapper>
                    <div>
                      <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                        {speciality.order.toString().padStart(2, '0')}.{' '}
                        {speciality.name[locale]}
                      </h3>
                      <p className="mt-1 text-body-sm text-ink-secondary">
                        {speciality.summary[locale]}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-8 lg:col-span-5">
              <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 sm:p-8">
                <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                  {locale === 'te'
                    ? 'జాబితా చేయబడిన చికిత్సలు'
                    : 'Listed Treatments & Procedures'}
                </h3>
                <ul className="mt-4 space-y-2.5 text-body-sm text-ink-secondary">
                  {LISTED_PROCEDURES.map((item) => (
                    <li
                      key={item.slug}
                      className="flex items-center justify-between border-b border-border-hairline/70 pb-2 last:border-b-0 last:pb-0"
                    >
                      <span className="font-medium text-navy-brand">
                        {item.name[locale]}
                      </span>
                    </li>
                  ))}
                </ul>

                <h4 className="mt-7 font-heading text-body font-semibold text-navy-brand">
                  {locale === 'te' ? 'సహాయక సేవలు' : 'On-Campus Services'}
                </h4>
                <ul className="mt-3 space-y-2 text-body-sm text-ink-secondary">
                  {LISTED_SUPPORT_SERVICES.map((service) => (
                    <li key={service.slug} className="font-medium text-emerald-brand">
                      • {service.name[locale]}
                    </li>
                  ))}
                </ul>
              </div>

              <AssistantSafetyNotice locale={locale} />
            </div>
          </div>
        </Container>
      </Section>

      <Section id="opd-schedule" surface="white">
        <Container>
          <div id="emergency-guidance" className="mb-10">
            <EmergencyBanner locale={locale} />
          </div>

          <EditorialGrid ratio="6-6">
            <OpdScheduleBlock locale={locale} />
            <AppointmentFoundationNotice locale={locale} />
          </EditorialGrid>
        </Container>
      </Section>
    </>
  );
}
