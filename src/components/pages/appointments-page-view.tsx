'use client';

import { useMemo } from 'react';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import type { InitialUrlPreselection } from '@/features/appointments/booking-state';
import { useLanguage } from '@/hooks/use-language';
import type { PublicSpecialityClientItem } from '@/lib/api/client-contracts';
import { AppointmentBookingFlow } from '@/components/appointments/appointment-booking-flow';
import { AppointmentPageIntro } from '@/components/appointments/appointment-page-intro';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EditorialSection, SignatureEditorialLine } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface AppointmentsPageViewProps {
  readonly serverTodayIst: string;
  readonly initialPreselection?: InitialUrlPreselection;
}

/**
 * Complete `/appointments` view combining breadcrumbs, concise intro,
 * live multi-step booking workspace, emergency access, and appointment FAQs.
 */
export function AppointmentsPageView({
  serverTodayIst,
  initialPreselection,
}: AppointmentsPageViewProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const initialSpecialities = useMemo<ReadonlyArray<PublicSpecialityClientItem>>(
    () =>
      SPECIALITIES_REGISTRY.map((spec) => ({
        id: spec.slug,
        slug: spec.slug,
        nameEn: spec.name.en,
        nameTe: spec.name.te,
        shortDescriptionEn: spec.summary.en,
        shortDescriptionTe: spec.summary.te,
        appointmentRequestEligible: true,
      })),
    [],
  );

  const appointmentFaqs = useMemo(
    () =>
      listPublishedCentralFaqs().filter((faq) =>
        ['consultations-appointments', 'website-privacy', 'emergency-assistance'].includes(
          faq.category,
        ),
      ),
    [],
  );

  return (
    <>
      <section
        aria-labelledby="appointment-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-10 sm:pt-6"
      >
        <Container>
          <Breadcrumbs
            className="mb-5"
            includeStructuredData
            items={[
              { label: isTe ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: isTe ? 'అపాయింట్మెంట్ కోసం అభ్యర్థించండి' : 'Request an Appointment',
                href: '/appointments',
                isImplemented: true,
              },
            ]}
          />

          <AppointmentPageIntro locale={locale} />
        </Container>
      </section>

      <EditorialSection surface="white">
        <AppointmentBookingFlow
          serverTodayIst={serverTodayIst}
          initialPreselection={initialPreselection}
          initialSpecialities={initialSpecialities}
        />
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <div className="space-y-8">
          <EmergencyContact locale={locale} variant="banner" />

          {appointmentFaqs.length > 0 && (
            <div className="space-y-6 pt-4">
              <SignatureEditorialLine width="sm" />
              <SectionHeading
                headingId="appointment-faqs-heading"
                eyebrow={isTe ? 'సాధారణ సందేహాలు' : 'APPOINTMENT QUESTIONS'}
                title={
                  isTe
                    ? 'అపాయింట్మెంట్ అభ్యర్థనలకు సంబంధించిన ప్రశ్నలు'
                    : 'Helpful answers before submitting your request'
                }
              />
              <EditorialAccordion
                items={appointmentFaqs.map((faq) => ({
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
