'use client';

import { MapPin, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';

export function FooterContact() {
  const { locale, dict } = useLanguage();

  return (
    <div>
      <h2 className="font-heading text-body-sm font-semibold uppercase tracking-[0.1em] text-gold-brand">
        {dict.footer.addressHeading}
      </h2>

      <address className="mt-4 not-italic text-body-sm text-ivory-brand/90">
        <p className="font-semibold text-clinical-white">
          {locale === 'te'
            ? HOSPITAL_CONFIG.teluguName
            : HOSPITAL_CONFIG.brandName}
        </p>

        <p className="mt-2 flex items-start gap-2 leading-relaxed">
          <MapPin className="mt-1 h-4 w-4 shrink-0 text-gold-brand" aria-hidden="true" />
          <span>{HOSPITAL_CONFIG.address.formatted[locale]}</span>
        </p>

        {HOSPITAL_CONFIG.address.plusCodeVerified &&
          HOSPITAL_CONFIG.address.plusCode && (
            <p className="mt-1.5 text-caption text-ivory-brand/70">
              Plus Code: {HOSPITAL_CONFIG.address.plusCode}
            </p>
          )}
      </address>

      <div className="mt-4 flex flex-col items-start gap-2.5 text-body-sm">
        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[36px] items-center gap-2 font-semibold text-clinical-white underline-offset-4 hover:text-gold-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
        >
          <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>
            {locale === 'te' ? 'ఫోన్: ' : 'Phone: '}
            {HOSPITAL_CONFIG.contact.primaryDisplay}
          </span>
        </a>

        <a
          href={HOSPITAL_CONFIG.address.directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-2 text-body-sm font-medium text-ivory-brand/90 underline-offset-4 hover:text-gold-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
        >
          <Navigation className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
          <span>{dict.common.getDirections}</span>
        </a>
      </div>
    </div>
  );
}
