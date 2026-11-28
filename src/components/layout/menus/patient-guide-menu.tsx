'use client';

import { PATIENT_GUIDE_NAV_ITEMS } from '@/config/navigation';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Container } from '@/components/ui/container';

export interface PatientGuideMenuProps {
  id: string;
  onClose: () => void;
}

export function PatientGuideMenu({ id, onClose }: PatientGuideMenuProps) {
  const { locale, dict } = useLanguage();

  return (
    <div
      id={id}
      role="region"
      aria-label={locale === 'te' ? 'రోగుల మార్గదర్శి మెనూ' : 'Patient guide menu'}
      className="absolute inset-x-0 top-full z-[var(--eh-z-mega-menu)] border-b border-border-hairline bg-clinical-white shadow-elevated"
    >
      <Container className="py-8">
        <div className="grid grid-cols-12 gap-8">
          <div className="col-span-4 border-r border-border-hairline pr-8">
            <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
              {dict.common.planYourVisit}
            </p>
            <h2 className="mt-2 font-heading text-title-sm font-semibold text-navy-brand">
              {locale === 'te'
                ? 'రోగులు మరియు కుటుంబ సభ్యుల సహాయం'
                : 'Patient & Visitor Guidance'}
            </h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              {dict.navigation.patientGuidePendingNote}
            </p>
          </div>

          <div className="col-span-8">
            <ul className="grid grid-cols-2 gap-x-8 gap-y-3">
              {PATIENT_GUIDE_NAV_ITEMS.map((item) => (
                <li key={item.key} className="border-b border-border-hairline/70 pb-3">
                  <NavigationAction
                    routeKey={item.routeKey}
                    href={item.href}
                    label={item.label[locale]}
                    onNavigate={onClose}
                    className="group block w-full rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                  >
                    <span className="block font-heading text-body-sm font-semibold text-navy-brand group-hover:text-emerald-brand">
                      {item.label[locale]}
                    </span>
                    {item.description && (
                      <span className="mt-0.5 block text-caption text-ink-muted">
                        {item.description[locale]}
                      </span>
                    )}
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
