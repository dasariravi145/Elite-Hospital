'use client';

import { useLanguage } from '@/hooks/use-language';

export function VirtualTourLoading() {
  const { locale } = useLanguage();

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-panel border border-border-hairline bg-ivory-elevated p-8 text-center"
    >
      <div
        className="h-9 w-9 animate-spin rounded-full border-2 border-emerald-brand border-t-transparent"
        aria-hidden="true"
      />
      <p className="font-heading text-title-sm font-semibold text-navy-brand">
        {locale === 'te'
          ? 'వర్చువల్ ఆసుపత్రి ఫౌండేషన్ లోడ్ అవుతోంది...'
          : 'Loading Virtual Hospital Foundation...'}
      </p>
      <p className="max-w-md text-body-sm text-ink-secondary">
        {locale === 'te'
          ? 'ఇంటరాక్టివ్ 3D వ్యూ సిద్ధమవుతోంది. మీరు ఎప్పుడైనా 2D ఆర్కిటెక్చరల్ సూచన మోడ్‌కు మారవచ్చు.'
          : 'Preparing the isolated 3D scene foundation. You can switch to the accessible 2D architectural reference view at any time.'}
      </p>
    </div>
  );
}
