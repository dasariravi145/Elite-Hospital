'use client';

import { Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ivory-brand font-sans text-navy-brand antialiased">
        <main className="mx-auto flex min-h-screen max-w-reading flex-col justify-center px-6 py-16">
          <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
            Elite Hospital · Tirupati
          </p>
          <h1 className="mt-3 font-heading text-title-lg font-semibold text-navy-brand">
            Something went wrong while loading this page.
          </h1>
          <p className="mt-3 text-body text-ink-secondary">
            We apologise for the interruption. You may try reloading the page, or contact
            our reception desk directly for assistance.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={reset}
              className="min-h-[44px] rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white"
            >
              Reload page
            </button>
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
