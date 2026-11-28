'use client';

import Link from 'next/link';
import { AlertTriangle, Phone, RotateCcw } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Root safety-net error boundary.
 * Never exposes stack traces, secrets, or internal provider diagnostics, and keeps
 * direct reception phone and India 112 emergency guidance available.
 */
export default function GlobalRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" className="min-h-[70vh] bg-ivory-brand py-16">
      <Container width="reading">
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-8">
          <SectionHeading
            as="h1"
            eyebrow="ELITE HOSPITAL · TIRUPATI"
            title="We could not display this page right now."
            subtitle="Please try reloading the section, or call Elite Hospital reception directly for immediate assistance."
          />

          <div
            role="note"
            className="mt-6 flex items-start gap-3 rounded-editorial border border-emergency-red/25 bg-emergency-soft p-4 text-body-sm text-navy-brand"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />
            <p>
              If this is a medical emergency, seek immediate emergency medical assistance or call{' '}
              <a href="tel:112" className="font-bold underline">
                112
              </a>
              .
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
            >
              <RotateCcw className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>Try Again</span>
            </button>

            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
            >
              <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span>Call Reception: {HOSPITAL_CONFIG.contact.primaryDisplay}</span>
            </a>

            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-editorial px-4 py-2.5 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              Return Home
            </Link>
          </div>
        </div>
      </Container>
    </main>
  );
}
