'use client';

import { useCallback, useRef, useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { DESKTOP_PRIMARY_NAV, isPathActive, isRouteAvailable } from '@/config/navigation';
import { useLanguage } from '@/hooks/use-language';
import { useMenuDismiss } from '@/hooks/use-menu-dismiss';
import { cn } from '@/lib/cn';
import { usePathname } from 'next/navigation';
import { NavigationAction } from '@/components/layout/navigation-action';
import { SpecialitiesMegaMenu } from '@/components/layout/menus/specialities-mega-menu';
import { TreatmentsMenu } from '@/components/layout/menus/treatments-menu';
import { PatientGuideMenu } from '@/components/layout/menus/patient-guide-menu';

type ActiveDesktopMenu = 'specialities' | 'treatments' | 'patient-guide' | null;

export interface DesktopNavigationProps {
  menuHostRef: React.RefObject<HTMLDivElement | null>;
}

export function DesktopNavigation({ menuHostRef }: DesktopNavigationProps) {
  const { locale, dict } = useLanguage();
  const pathname = usePathname() ?? '/';
  const [openMenu, setOpenMenu] = useState<ActiveDesktopMenu>(null);
  const activeTriggerRef = useRef<HTMLButtonElement | null>(null);

  const closeMenu = useCallback(() => {
    setOpenMenu(null);
  }, []);

  useMenuDismiss({
    isOpen: openMenu !== null,
    onClose: closeMenu,
    containerRef: menuHostRef,
    triggerRef: activeTriggerRef,
  });

  return (
    <div className="hidden min-w-0 flex-1 items-center justify-between gap-2 xl:gap-4 lg:flex">
      <nav
        aria-label={dict.navigation.primaryNavLabel}
        className={cn(
          'mx-auto flex min-w-0 items-center',
          locale === 'te' ? 'gap-2 xl:gap-3 2xl:gap-5' : 'gap-2.5 xl:gap-4 2xl:gap-6',
        )}
      >
        {DESKTOP_PRIMARY_NAV.map((item) => {
          if (item.menuType) {
            const menuKey = item.menuType;
            const isOpen = openMenu === menuKey;
            const isActive =
              isRouteAvailable(item.routeKey) && isPathActive(pathname, item.href);

            return (
              <button
                key={item.key}
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="true"
                aria-controls={`desktop-menu-${menuKey}`}
                onClick={(event) => {
                  activeTriggerRef.current = event.currentTarget;
                  setOpenMenu((prev) => (prev === menuKey ? null : menuKey));
                }}
                className={cn(
                  'relative inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap px-0.5 text-[0.8125rem] font-medium transition-colors xl:px-1 xl:text-[0.875rem] 2xl:text-[0.9375rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm',
                  isOpen || isActive
                    ? 'text-emerald-brand'
                    : 'text-navy-brand hover:text-emerald-brand',
                )}
              >
                <span>{item.label[locale]}</span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-150',
                    isOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
                {(isOpen || isActive) && (
                  <span
                    className="absolute inset-x-1 bottom-1.5 h-[2px] bg-gold-brand"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          }

          return (
            <NavigationAction
              key={item.key}
              routeKey={item.routeKey}
              href={item.href}
              label={item.label[locale]}
              onNavigate={closeMenu}
              className="relative inline-flex min-h-[44px] items-center whitespace-nowrap px-0.5 text-[0.8125rem] font-medium text-navy-brand transition-colors hover:text-emerald-brand xl:px-1 xl:text-[0.875rem] 2xl:text-[0.9375rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
              activeClassName="text-emerald-brand after:absolute after:inset-x-1 after:bottom-1.5 after:h-[2px] after:bg-gold-brand"
            />
          );
        })}
      </nav>

      {/* Right CTA: Book a Consultation */}
      <div className="shrink-0">
        <NavigationAction
          routeKey="appointments"
          href="/appointments"
          label={dict.common.bookConsultation}
          onNavigate={closeMenu}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-editorial bg-emerald-brand px-3 py-2 text-[0.8125rem] font-semibold text-clinical-white transition-colors hover:bg-emerald-deep xl:px-4 xl:text-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
        >
          <Calendar className="h-4 w-4 shrink-0 text-gold-brand" aria-hidden="true" />
          <span>{dict.common.bookConsultation}</span>
        </NavigationAction>
      </div>

      {openMenu === 'specialities' && (
        <SpecialitiesMegaMenu id="desktop-menu-specialities" onClose={closeMenu} />
      )}
      {openMenu === 'treatments' && (
        <TreatmentsMenu id="desktop-menu-treatments" onClose={closeMenu} />
      )}
      {openMenu === 'patient-guide' && (
        <PatientGuideMenu id="desktop-menu-patient-guide" onClose={closeMenu} />
      )}
    </div>
  );
}
