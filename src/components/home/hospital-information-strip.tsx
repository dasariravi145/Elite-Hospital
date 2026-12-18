'use client';

import { useLanguage } from '@/hooks/use-language';
import { HospitalStatisticsStrip } from '@/components/medical/hospital-statistics-strip';
import { Container } from '@/components/ui/container';

/**
 * Section 03: Refined horizontal hospital information & trust indicator strip.
 */
export function HospitalInformationStrip() {
  const { locale } = useLanguage();

  return (
    <section
      aria-label={locale === 'te' ? 'ఆసుపత్రి ప్రధాన వివరాలు' : 'Hospital overview indicators'}
      className="border-b border-border-hairline bg-clinical-white py-8 sm:py-10"
    >
      <Container>
        <HospitalStatisticsStrip
          locale={locale}
          includeSuppliedGoogleListing
          excludeIcuCapacity
        />
      </Container>
    </section>
  );
}
