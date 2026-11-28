'use client';

import { Calendar, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';

/**
 * Mobile-only bottom patient quick-action bar (`< lg`).
 * Fixed safely with device inset padding, restrained borders, and clear targets
 * for calling Elite Hospital, requesting a consultation, or opening directions.
 */
export function MobileQuickActions() {
  const { locale, dict } = useLanguage();

  return (
    <div
      role="region"
      aria-label={dict.navigation.quickActionsLabel}
      className="fixed inset-x-0 bottom-0 z-[var(--eh-z-mobile-quick-bar)] border-t border-border-hairline bg-clinical-white/95 backdrop-blur-sm lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-3 divide-x divide-border-hairline pb-[env(safe-area-inset-bottom)]">
        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-2 py-2 text-center text-[0.75rem] font-semibold text-navy-brand transition-colors hover:bg-ivory-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-brand"
        >
          <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span className="truncate">
            {locale === 'te' ? 'కాల్ చేయండి' : 'Call Hospital'}
          </span>
        </a>

        <NavigationAction
          routeKey="appointments"
          href="/appointments"
          label={dict.common.bookAppointment}
          className="flex min-h-[54px] w-full flex-col items-center justify-center gap-0.5 bg-emerald-brand px-2 py-2 text-center text-[0.75rem] font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-brand"
        >
          <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span className="truncate">
            {locale === 'te' ? 'అపాయింట్‌మెంట్' : 'Book Appointment'}
          </span>
        </NavigationAction>

        <a
          href={HOSPITAL_CONFIG.address.directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-2 py-2 text-center text-[0.75rem] font-semibold text-navy-brand transition-colors hover:bg-ivory-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-brand"
        >
          <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span className="truncate">{dict.common.getDirections}</span>
        </a>
      </div>
    </div>
  );
}
