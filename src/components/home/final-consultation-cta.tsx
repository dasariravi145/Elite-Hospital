'use client';

import { HOMEPAGE_COPY } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { Container } from '@/components/ui/container';
import { SignatureEditorialLine } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 16: Final calm consultation call to action preceding the Signature Footer.
 */
export function FinalConsultationCTA() {
  const { locale } = useLanguage();

  return (
    <section
      aria-labelledby="final-cta-heading"
      className="bg-sage-brand/60 py-8 sm:py-12 lg:py-14"
    >
      <Container width="editorial">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-reading space-y-4">
            <SignatureEditorialLine width="md" />
            <SectionHeading
              headingId="final-cta-heading"
              title={HOMEPAGE_COPY.finalCta.heading[locale]}
              subtitle={HOMEPAGE_COPY.finalCta.subtitle[locale]}
            />
          </div>

          <div className="shrink-0">
            <ConsultationCta variant="primary" showReceptionPhone />
          </div>
        </div>
      </Container>
    </section>
  );
}
