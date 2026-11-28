'use client';

import { useRef, useState } from 'react';
import { Calendar, Menu, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';
import { Container } from '@/components/ui/container';
import { HospitalBrand } from '@/components/layout/hospital-brand';
import { MobileNavigation } from '@/components/layout/mobile-navigation';
import { NavigationAction } from '@/components/layout/navigation-action';

/**
 * Purpose-built mobile and tablet header (`< lg`) featuring brand wordmark,
 * immediate click-to-call access, compact consultation action on wider mobile/tablet,
 * and an accessible full-panel drawer toggle.
 */
export function MobileHeader() {
  const { locale, dict } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <div className="border-b border-border-hairline bg-clinical-white lg:hidden">
        <Container className="flex min-h-[64px] items-center justify-between gap-2 px-4 py-2">
          <div className="min-w-0">
            <HospitalBrand locale={locale} compact showTagline={false} />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              aria-label={`${dict.common.callHospital}: ${HOSPITAL_CONFIG.contact.primaryDisplay}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-editorial border border-emerald-brand/25 bg-sage-brand/70 px-3 py-2 text-caption font-semibold text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">
                {locale === 'te' ? 'కాల్' : 'Call'}
              </span>
            </a>

            <NavigationAction
              routeKey="appointments"
              href="/appointments"
              label={dict.common.bookConsultation}
              className="hidden min-h-[44px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3.5 py-2 text-caption font-semibold text-clinical-white sm:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Calendar className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
              <span>{locale === 'te' ? 'బుక్ చేయండి' : 'Book'}</span>
            </NavigationAction>

            <button
              ref={toggleRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-navigation-drawer"
              aria-label={dict.common.openMenu}
              className="inline-flex h-11 w-11 items-center justify-center rounded-editorial border border-border-hairline bg-clinical-white text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </Container>
      </div>

      <MobileNavigation
        id="mobile-navigation-drawer"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        restoreFocusRef={toggleRef}
      />
    </>
  );
}
