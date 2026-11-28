'use client';

import type { NavItem } from '@/config/navigation';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';

export interface FooterNavigationProps {
  heading: string;
  items: ReadonlyArray<NavItem>;
}

export function FooterNavigation({ heading, items }: FooterNavigationProps) {
  const { locale } = useLanguage();

  return (
    <div>
      <h2 className="font-heading text-body-sm font-semibold uppercase tracking-[0.1em] text-gold-brand">
        {heading}
      </h2>
      <ul className="mt-4 space-y-1.5">
        {items.map((item) => (
          <li key={item.key}>
            <NavigationAction
              routeKey={item.routeKey}
              href={item.href}
              label={item.label[locale]}
              className="inline-flex min-h-[36px] items-center text-body-sm text-ivory-brand/90 underline-offset-4 transition-colors hover:text-clinical-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
