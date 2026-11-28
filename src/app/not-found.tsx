import Link from 'next/link';
import { Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

export default function NotFound() {
  return (
    <main id="main-content" className="min-h-[75vh] py-20">
      <Container width="reading">
        <SectionHeading
          as="h1"
          eyebrow="404 · Page Not Available"
          title="This page could not be found."
          subtitle="The page you requested may not yet be published in this initial platform phase, or the address may have been entered incorrectly."
        />

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-editorial bg-emerald-brand px-6 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
          >
            Return to Hospital Overview
          </Link>

          <Link
            href="/specialities"
            className="inline-flex min-h-[44px] items-center justify-center rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
          >
            Explore Specialities
          </Link>

          <Link
            href="/appointments"
            className="inline-flex min-h-[44px] items-center justify-center rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
          >
            Request an Appointment
          </Link>

          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
          >
            <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
            <span>Call Reception: {HOSPITAL_CONFIG.contact.primaryDisplay}</span>
          </a>
        </div>
      </Container>
    </main>
  );
}
