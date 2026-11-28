'use client';

import { MapPin, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Container } from '@/components/ui/container';
import { LanguageSwitcher } from '@/components/ui/language-switcher';

/**
 * Refined utility bar above primary navigation.
 * Desktop highlights Tirupati location, directions, urgent 112/emergency info link,
 * general hospital phone contact, and language switcher.
 */
export function HospitalUtilityBar() {
  const { locale, dict } = useLanguage();

  return (
    <div
      role="region"
      aria-label={dict.navigation.utilityBarLabel}
      className="border-b border-emerald-brand/30 bg-navy-brand text-ivory-brand"
    >
      <Container className="flex min-h-[44px] items-center justify-between gap-3 py-1.5 text-caption">
        {/* Desktop left: Location & accessible directions */}
        <div className="hidden items-center gap-3 lg:flex">
          <span className="inline-flex items-center gap-1.5 text-ivory-brand/90">
            <MapPin className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
            <span>{dict.common.locationShort}</span>
          </span>

          <span className="h-3.5 w-px bg-ivory-brand/25" aria-hidden="true" />

          <a
            href={HOSPITAL_CONFIG.address.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[32px] items-center gap-1.5 font-medium text-ivory-brand underline-offset-4 transition-colors hover:text-gold-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
          >
            <Navigation className="h-3 w-3 text-gold-brand" aria-hidden="true" />
            <span>{dict.common.getDirections}</span>
          </a>
        </div>

        {/* Mobile left: simplified click-to-call priority */}
        <div className="flex items-center gap-2 lg:hidden">
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
          >
            <Phone className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
            <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
          </a>
        </div>

        {/* Right: Urgent assistance info link, click-to-call (desktop), and English / తెలుగు selector */}
        <div className="flex items-center gap-3 sm:gap-4">
          <NavigationAction
            routeKey="emergency"
            href="/emergency"
            label={dict.common.emergencyLabel}
            className="hidden items-center gap-2 text-ivory-brand/85 transition-colors hover:text-gold-brand lg:inline-flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold-brand" aria-hidden="true" />
            <span>{dict.common.emergencyLabel}</span>
          </NavigationAction>

          <span className="hidden h-3.5 w-px bg-ivory-brand/25 lg:inline-block" aria-hidden="true" />

          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            aria-label={`${dict.common.callHospital}: ${HOSPITAL_CONFIG.contact.primaryDisplay}`}
            className="hidden min-h-[32px] items-center gap-1.5 font-semibold text-clinical-white transition-colors hover:text-gold-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm lg:inline-flex"
          >
            <Phone className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
            <span>
              {locale === 'te' ? 'రిసెప్షన్: ' : ''}
              {HOSPITAL_CONFIG.contact.primaryDisplay}
            </span>
          </a>

          <span className="hidden h-3.5 w-px bg-ivory-brand/25 lg:inline-block" aria-hidden="true" />

          <LanguageSwitcher variant="compact" />
        </div>
      </Container>
    </div>
  );
}
