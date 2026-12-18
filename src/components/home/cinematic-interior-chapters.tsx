'use client';

import Link from 'next/link';
import { ArrowRight, Box, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { Container } from '@/components/ui/container';

/**
 * Scenes 03 & 04 — Inside the Hospital & Patient Care:
 * Typography-led editorial chapters preserving privacy and publication boundaries
 * (raw corridor Practo watermark & occupied inpatient ward screenshots omitted publicly).
 */
export function CinematicInteriorChapters() {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';

  return (
    <section
      id="architectural-spaces"
      aria-labelledby="architectural-spaces-heading"
      className="border-b border-border-hairline bg-sage-brand/30 py-14 sm:py-20"
    >
      <Container>
        <EditorialReveal>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            {/* Patient Visit Guidance */}
            <article className="space-y-4 border-t-2 border-emerald-brand pt-6 lg:col-span-6">
              <p className="text-caption font-semibold uppercase tracking-[0.16em] text-gold-ink">
                {isTelugu ? 'రోగుల సందర్శన' : 'PATIENT VISIT'}
              </p>
              <h2
                id="architectural-spaces-heading"
                className="font-heading text-heading font-semibold tracking-tight text-navy-brand"
              >
                {isTelugu ? 'మీ సంరక్షణ చుట్టూ రూపొందించబడినది.' : 'Designed around your care.'}
              </h2>
              <p className="max-w-lg text-body text-ink-secondary">
                {isTelugu
                  ? 'మీరు ఆసుపత్రికి వచ్చినప్పటి నుండి వైద్య సంప్రదింపు వరకు స్పష్టమైన రిసెప్షన్ సహాయం మరియు మార్గదర్శక వివరాలు.'
                  : 'Clear reception assistance from the moment you arrive through your outpatient consultation in Tirupati.'}
              </p>
              <div className="flex flex-wrap items-center gap-5 pt-2">
                <Link
                  href="/patient-guide"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
                >
                  <span>{isTelugu ? 'రోగుల మార్గదర్శి' : 'Patient Visit Guide'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/virtual-tour?mode=interactive"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-semibold text-navy-brand underline-offset-4 hover:text-emerald-brand hover:underline"
                >
                  <Box className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'ఖాళీ 3D కారిడార్ నమూనా' : 'Explore Architectural Model'}
                  </span>
                </Link>
              </div>
            </article>

            {/* Inpatient Care Guidance */}
            <article className="space-y-4 border-t-2 border-gold-brand pt-6 lg:col-span-6">
              <p className="text-caption font-semibold uppercase tracking-[0.16em] text-gold-ink">
                {isTelugu ? 'ఇన్‌పేషెంట్ సంరక్షణ' : 'INPATIENT CARE'}
              </p>
              <h3 className="font-heading text-heading font-semibold tracking-tight text-navy-brand">
                {isTelugu ? 'ఆప్యాయతతో కూడిన వైద్య సంరక్షణ.' : 'Care with compassion.'}
              </h3>
              <p className="max-w-lg text-body text-ink-secondary">
                {isTelugu
                  ? 'రోగులు మరియు వారి కుటుంబాలకు అడ్మిషన్, విశ్రాంతి మరియు సందర్శన వివరాలపై ఆసుపత్రి రిసెప్షన్ నుండి నేరుగా సహాయం లభిస్తుంది.'
                  : 'Attentive inpatient support guided directly by our hospital reception team for smooth admission and family coordination.'}
              </p>
              <div className="flex flex-wrap items-center gap-5 pt-2">
                <Link
                  href="/admission"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
                >
                  <span>{isTelugu ? 'అడ్మిషన్ వివరాలు' : 'Admission Guidance'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <span className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
                  <ShieldCheck className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>
                    {isTelugu
                      ? 'గోప్యతతో కూడిన రోగుల సంరక్షణ'
                      : 'Patient privacy respected throughout care'}
                  </span>
                </span>
              </div>
            </article>
          </div>
        </EditorialReveal>
      </Container>
    </section>
  );
}
