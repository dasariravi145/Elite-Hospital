'use client';

import { ArrowRight } from 'lucide-react';
import { TREATMENT_NAV_GROUPS } from '@/config/navigation';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Container } from '@/components/ui/container';

export interface TreatmentsMenuProps {
  id: string;
  onClose: () => void;
}

export function TreatmentsMenu({ id, onClose }: TreatmentsMenuProps) {
  const { locale, dict } = useLanguage();

  return (
    <div
      id={id}
      role="region"
      aria-label={locale === 'te' ? 'చికిత్సల మెనూ' : 'Treatments menu'}
      className="absolute inset-x-0 top-full z-[var(--eh-z-mega-menu)] border-b border-border-hairline bg-clinical-white shadow-elevated"
    >
      <Container className="py-8">
        <div className="grid grid-cols-12 gap-8">
          <div className="col-span-4 border-r border-border-hairline pr-8">
            <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
              {locale === 'te' ? 'చికిత్సలు & సేవలు' : 'Clinical Procedures'}
            </p>
            <h2 className="mt-2 font-heading text-title-sm font-semibold text-navy-brand">
              {locale === 'te'
                ? 'జాబితా చేసిన చికిత్సలు మరియు ఆసుపత్రి సేవలు'
                : 'Listed Treatments & Support Services'}
            </h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              {dict.navigation.treatmentsPendingNote}
            </p>

            <div className="mt-5">
              <NavigationAction
                routeKey="treatments"
                href="/treatments"
                label={dict.navigation.viewAllTreatments}
                onNavigate={onClose}
                className="inline-flex min-h-[40px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
              >
                <span>{dict.navigation.viewAllTreatments}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </NavigationAction>
            </div>
          </div>

          <div className="col-span-8 grid grid-cols-3 gap-6">
            {TREATMENT_NAV_GROUPS.map((group) => (
              <div key={group.key}>
                <h3 className="border-b border-border-hairline pb-2 text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  {group.title[locale]}
                </h3>
                <ul className="mt-3 space-y-1">
                  {group.items.map((item) => (
                    <li key={item.slug}>
                      <NavigationAction
                        routeKey={item.routeKey}
                        href={item.href}
                        label={item.label[locale]}
                        onNavigate={onClose}
                        className="flex min-h-[40px] w-full items-center text-body-sm font-medium text-navy-brand transition-colors hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
