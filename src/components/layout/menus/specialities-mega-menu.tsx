'use client';

import { ArrowRight, Calendar } from 'lucide-react';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { Container } from '@/components/ui/container';

export interface SpecialitiesMegaMenuProps {
  id: string;
  onClose: () => void;
}

/**
 * Multi-column editorial specialities mega menu showcasing all 8 Elite Hospital
 * specialities without fabricated doctor availability or marketing bloat.
 */
export function SpecialitiesMegaMenu({ id, onClose }: SpecialitiesMegaMenuProps) {
  const { locale, dict } = useLanguage();

  return (
    <div
      id={id}
      role="region"
      aria-label={locale === 'te' ? 'వైద్య విభాగాల మెనూ' : 'Specialities menu'}
      className="absolute inset-x-0 top-full z-[var(--eh-z-mega-menu)] border-b border-border-hairline bg-clinical-white shadow-elevated"
    >
      <Container className="py-8">
        <div className="grid grid-cols-12 gap-8">
          {/* Left editorial introduction */}
          <div className="col-span-4 flex flex-col justify-between border-r border-border-hairline pr-8">
            <div>
              <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
                {locale === 'te' ? 'వైద్య విభాగాలు' : 'Medical Departments'}
              </p>
              <h2 className="mt-2 font-heading text-title-md font-semibold text-navy-brand">
                {dict.navigation.specialitiesHeading}
              </h2>
              <p className="mt-2 text-body-sm text-ink-secondary">
                {dict.navigation.specialitiesSubheading}
              </p>
            </div>

            <div className="mt-6 flex flex-col items-start gap-3">
              <NavigationAction
                routeKey="specialities"
                href="/specialities"
                label={dict.navigation.viewAllSpecialities}
                onNavigate={onClose}
                className="inline-flex min-h-[40px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
              >
                <span>{dict.navigation.viewAllSpecialities}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </NavigationAction>

              <NavigationAction
                routeKey="appointments"
                href="/appointments"
                label={dict.common.bookConsultation}
                onNavigate={onClose}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>{dict.common.bookConsultation}</span>
              </NavigationAction>
            </div>
          </div>

          {/* Right 2-column list of the 8 Elite Hospital specialities */}
          <div className="col-span-8">
            <ul className="grid grid-cols-2 gap-x-8 gap-y-1">
              {SPECIALITIES_REGISTRY.map((speciality) => (
                <li key={speciality.slug} className="border-b border-border-hairline/70">
                  <NavigationAction
                    routeKey="specialityDetail"
                    href={`/specialities/${speciality.slug}`}
                    label={speciality.name[locale]}
                    onNavigate={onClose}
                    className="group flex min-h-[52px] w-full items-center gap-3.5 py-2.5 text-left transition-colors hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-editorial border border-emerald-brand/15 bg-sage-brand text-emerald-brand transition-colors group-hover:bg-emerald-brand group-hover:text-clinical-white">
                      <SpecialityIcon slug={speciality.slug} />
                    </span>
                    <span className="font-heading text-body-sm font-semibold text-navy-brand group-hover:text-emerald-brand">
                      {speciality.name[locale]}
                    </span>
                  </NavigationAction>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </div>
  );
}
