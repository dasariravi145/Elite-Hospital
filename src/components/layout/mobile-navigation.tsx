'use client';

import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, X } from 'lucide-react';
import {
  PATIENT_GUIDE_NAV_ITEMS,
  TREATMENT_NAV_GROUPS,
} from '@/config/navigation';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import { HospitalBrand } from '@/components/layout/hospital-brand';
import { NavigationAction } from '@/components/layout/navigation-action';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { LanguageSwitcher } from '@/components/ui/language-switcher';

export interface MobileNavigationProps {
  id: string;
  open: boolean;
  onClose: () => void;
  restoreFocusRef: React.RefObject<HTMLButtonElement | null>;
}

type ExpandableGroup = 'specialities' | 'treatments' | 'patient-guide' | null;

/**
 * Accessible full-screen mobile navigation drawer built for elderly patients
 * and budget smartphones: generous touch targets, scroll locking, Escape dismissal,
 * expandable care groups, and direct emergency access.
 */
export function MobileNavigation({
  id,
  open,
  onClose,
  restoreFocusRef,
}: MobileNavigationProps) {
  const { locale, dict } = useLanguage();
  const [expandedGroup, setExpandedGroup] = useState<ExpandableGroup>('specialities');
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        restoreFocusRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, restoreFocusRef]);

  const handleClose = () => {
    onClose();
    restoreFocusRef.current?.focus();
  };

  if (!open) {
    return null;
  }

  return (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={dict.navigation.mobileNavLabel}
      className="fixed inset-0 z-[var(--eh-z-mobile-drawer)] flex flex-col bg-ivory-brand lg:hidden"
    >
      {/* Top bar inside mobile drawer */}
      <div className="flex min-h-[64px] items-center justify-between gap-3 border-b border-border-hairline bg-clinical-white px-4 py-2.5">
        <HospitalBrand locale={locale} compact showTagline={false} />
        <button
          ref={closeButtonRef}
          type="button"
          onClick={handleClose}
          aria-label={dict.common.closeMenu}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-editorial border border-border-hairline text-navy-brand transition-colors hover:bg-ivory-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable navigation content */}
      <nav
        aria-label={dict.navigation.mobileNavLabel}
        className="flex-1 overflow-y-auto px-4 py-5 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        {/* Primary Consultation CTA & Language Switch */}
        <div className="flex flex-col gap-3 border-b border-border-hairline pb-5">
          <NavigationAction
            routeKey="appointments"
            href="/appointments"
            label={dict.common.bookConsultation}
            onNavigate={onClose}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-editorial bg-emerald-brand px-5 py-3 text-body font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
            <span>{dict.common.bookConsultation}</span>
          </NavigationAction>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-body-sm font-medium text-ink-secondary">
              {dict.common.languageLabel}
            </span>
            <LanguageSwitcher />
          </div>
        </div>

        {/* Core top-level destinations */}
        <ul className="divide-y divide-border-hairline border-b border-border-hairline">
          <li>
            <NavigationAction
              routeKey="home"
              href="/"
              label={locale === 'te' ? 'హోమ్' : 'Home'}
              onNavigate={onClose}
              className="flex min-h-[48px] w-full items-center py-2.5 font-heading text-body font-semibold text-navy-brand"
            />
          </li>
          <li>
            <NavigationAction
              routeKey="about"
              href="/about"
              label={locale === 'te' ? 'ఎలైట్ హాస్పిటల్ గురించి' : 'About Elite Hospital'}
              onNavigate={onClose}
              className="flex min-h-[48px] w-full items-center py-2.5 font-heading text-body font-semibold text-navy-brand"
            />
          </li>

          {/* Expandable Specialities */}
          <li>
            <button
              type="button"
              aria-expanded={expandedGroup === 'specialities'}
              onClick={() =>
                setExpandedGroup((prev) =>
                  prev === 'specialities' ? null : 'specialities',
                )
              }
              className="flex min-h-[48px] w-full items-center justify-between py-2.5 font-heading text-body font-semibold text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <span>{locale === 'te' ? 'వైద్య విభాగాలు' : 'Specialities'}</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-ink-muted transition-transform duration-150',
                  expandedGroup === 'specialities' && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>
            {expandedGroup === 'specialities' && (
              <ul className="mb-3 space-y-1 pl-2">
                {SPECIALITIES_REGISTRY.map((spec) => (
                  <li key={spec.slug}>
                    <NavigationAction
                      routeKey="specialityDetail"
                      href={`/specialities/${spec.slug}`}
                      label={spec.name[locale]}
                      onNavigate={onClose}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-editorial px-2 text-body-sm font-medium text-ink-secondary hover:bg-sage-brand/60 hover:text-emerald-brand"
                    >
                      <SpecialityIcon slug={spec.slug} className="h-4 w-4 text-emerald-brand" />
                      <span>{spec.name[locale]}</span>
                    </NavigationAction>
                  </li>
                ))}
              </ul>
            )}
          </li>

          <li>
            <NavigationAction
              routeKey="doctors"
              href="/doctors"
              label={locale === 'te' ? 'వైద్యులు' : 'Doctors'}
              onNavigate={onClose}
              className="flex min-h-[48px] w-full items-center py-2.5 font-heading text-body font-semibold text-navy-brand"
            />
          </li>

          {/* Expandable Treatments */}
          <li>
            <button
              type="button"
              aria-expanded={expandedGroup === 'treatments'}
              onClick={() =>
                setExpandedGroup((prev) =>
                  prev === 'treatments' ? null : 'treatments',
                )
              }
              className="flex min-h-[48px] w-full items-center justify-between py-2.5 font-heading text-body font-semibold text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <span>{locale === 'te' ? 'చికిత్సలు & సేవలు' : 'Treatments'}</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-ink-muted transition-transform duration-150',
                  expandedGroup === 'treatments' && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>
            {expandedGroup === 'treatments' && (
              <div className="mb-3 space-y-3 pl-2">
                {TREATMENT_NAV_GROUPS.map((group) => (
                  <div key={group.key}>
                    <p className="px-2 text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                      {group.title[locale]}
                    </p>
                    <ul className="mt-1 space-y-0.5">
                      {group.items.map((item) => (
                        <li key={item.slug}>
                          <NavigationAction
                            routeKey={item.routeKey}
                            href={item.href}
                            label={item.label[locale]}
                            onNavigate={onClose}
                            className="flex min-h-[44px] w-full items-center rounded-editorial px-2 text-body-sm font-medium text-ink-secondary hover:bg-sage-brand/60 hover:text-emerald-brand"
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </li>

          {/* Expandable Patient Guide */}
          <li>
            <button
              type="button"
              aria-expanded={expandedGroup === 'patient-guide'}
              onClick={() =>
                setExpandedGroup((prev) =>
                  prev === 'patient-guide' ? null : 'patient-guide',
                )
              }
              className="flex min-h-[48px] w-full items-center justify-between py-2.5 font-heading text-body font-semibold text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <span>{locale === 'te' ? 'రోగుల మార్గదర్శి' : 'Patient Guide'}</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-ink-muted transition-transform duration-150',
                  expandedGroup === 'patient-guide' && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>
            {expandedGroup === 'patient-guide' && (
              <ul className="mb-3 space-y-0.5 pl-2">
                {PATIENT_GUIDE_NAV_ITEMS.map((item) => (
                  <li key={item.key}>
                    <NavigationAction
                      routeKey={item.routeKey}
                      href={item.href}
                      label={item.label[locale]}
                      onNavigate={onClose}
                      className="flex min-h-[44px] w-full items-center rounded-editorial px-2 text-body-sm font-medium text-ink-secondary hover:bg-sage-brand/60 hover:text-emerald-brand"
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>

          <li>
            <NavigationAction
              routeKey="contact"
              href="/contact"
              label={locale === 'te' ? 'సంప్రదించండి' : 'Contact'}
              onNavigate={onClose}
              className="flex min-h-[48px] w-full items-center py-2.5 font-heading text-body font-semibold text-navy-brand"
            />
          </li>
        </ul>

        <div className="mt-6">
          <EmergencyContact
            locale={locale}
            variant="compact"
            showEmergencyRouteAction={false}
          />
        </div>
      </nav>
    </div>
  );
}
