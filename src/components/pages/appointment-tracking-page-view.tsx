'use client';

import { useMemo } from 'react';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import { useLanguage } from '@/hooks/use-language';
import { AppointmentTrackingFlow } from '@/components/appointments/tracking/appointment-tracking-flow';
import { TrackingIntro } from '@/components/appointments/tracking/tracking-intro';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EditorialSection, SignatureEditorialLine } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface AppointmentTrackingPageViewProps {
  readonly serverTodayIst: string;
}

/**
 * Full `/appointments/status` view combining breadcrumbs, editorial tracking intro,
 * secure verification/management workspace, emergency access, and tracking FAQs.
 */
export function AppointmentTrackingPageView({
  serverTodayIst,
}: AppointmentTrackingPageViewProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const trackingFaqs = useMemo(
    () =>
      listPublishedCentralFaqs().filter((faq) =>
        ['consultations-appointments', 'website-privacy'].includes(faq.category),
      ),
    [],
  );

  return (
    <>
      <section
        aria-labelledby="tracking-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-10 pt-6 sm:pb-14 sm:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-7"
            includeStructuredData
            items={[
              { label: isTe ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: isTe ? 'అపాయింట్మెంట్ అభ్యర్థన' : 'Appointments',
                href: '/appointments',
                isImplemented: true,
              },
              {
                label: APPOINTMENT_TRACKING_COPY.labels.trackAppointment[locale],
                href: '/appointments/status',
                isImplemented: true,
              },
            ]}
          />

          <TrackingIntro locale={locale} />
        </Container>
      </section>

      <EditorialSection surface="white">
        <AppointmentTrackingFlow serverTodayIst={serverTodayIst} />
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <div className="space-y-8">
          <EmergencyContact locale={locale} variant="banner" />

          {trackingFaqs.length > 0 && (
            <div className="space-y-6 pt-4">
              <SignatureEditorialLine width="sm" />
              <SectionHeading
                headingId="tracking-faqs-heading"
                eyebrow={isTe ? 'సందేహాలు' : 'TRACKING QUESTIONS'}
                title={
                  isTe
                    ? 'అపాయింట్మెంట్ స్థితి & మార్పుల గురించి ప్రశ్నలు'
                    : 'Questions about checking or updating your appointment'
                }
              />
              <EditorialAccordion
                items={trackingFaqs.map((faq) => ({
                  id: faq.id,
                  title: faq.question[locale],
                  content: <p className="text-body-sm text-ink-secondary">{faq.answer[locale]}</p>,
                }))}
              />
            </div>
          )}
        </div>
      </EditorialSection>
    </>
  );
}
