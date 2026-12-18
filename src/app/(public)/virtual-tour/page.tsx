import type { Metadata } from 'next';
import { Container } from '@/components/ui/container';
import { VirtualTourLoader } from '@/features/virtual-tour/components/virtual-tour-loader';
import { buildRouteMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildRouteMetadata({
  routeKey: 'virtualTour',
  titleOverride: 'Virtual Hospital Tour (Preview Foundation) | Elite Hospital Tirupati',
  descriptionOverride:
    'Optional architectural reference and 3D virtual hospital tour foundation for Elite Hospital, Reddy and Reddy Colony, Tirupati.',
  canonicalPath: '/virtual-tour',
});

export default function VirtualTourPage() {
  return (
    <section className="bg-ivory-brand py-10 sm:py-14">
      <Container className="space-y-8">
        <header className="max-w-3xl space-y-3">
          <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
            Elite Hospital, Tirupati · Architectural Reference
          </p>
          <h1 className="font-heading text-inner-display font-semibold text-navy-brand">
            Virtual Hospital Tour Foundation
          </h1>
          <p className="text-body-lg text-ink-secondary">
            Explore photographically verified areas of Elite Hospital, Tirupati. Areas
            without supporting photographs remain explicitly unmodelled.
          </p>
        </header>

        <VirtualTourLoader />
      </Container>
    </section>
  );
}
