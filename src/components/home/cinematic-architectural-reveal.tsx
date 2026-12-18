'use client';

import { useMemo, useRef } from 'react';
import Link from 'next/link';
import { motion, useInView, useScroll, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { CINEMATIC_MEDIA_VERSION } from '@/content/cinematic-media';
import { useLanguage } from '@/hooks/use-language';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import {
  ScrollScrubbedPhotoCanvas,
  buildSequenceFramePaths,
} from '@/components/shared/scroll-scrubbed-canvas';
import { Container } from '@/components/ui/container';

const ARRIVAL_FRAME_COUNT = 24;

/**
 * Scene 02 — Arrival at Elite Hospital:
 * Pinned scroll-scrubbed photographic sequence rendered on HTML Canvas transitioning
 * deterministically from upper facade down into main entrance signage and canopy.
 * Plays reversibly on upward and downward scroll; reduces cleanly to finished frame
 * when `prefers-reduced-motion` is active.
 */
export function CinematicArchitecturalReveal() {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';
  const prefersReduced = usePrefersReducedMotion();
  const trackRef = useRef<HTMLElement>(null);
  const inView = useInView(trackRef, { margin: '400px 0px' });

  const frames = useMemo(
    () =>
      buildSequenceFramePaths(
        '/images/hospital-cinematic/sequences/arrival',
        ARRIVAL_FRAME_COUNT,
        CINEMATIC_MEDIA_VERSION,
      ),
    [],
  );

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start end', 'end start'],
  });

  // Reversible synchronized copy fades (kept clearly legible >= 0.55 opacity)
  const firstCaptionOpacity = useTransform(scrollYProgress, [0.12, 0.28, 0.48, 0.56], [0.55, 1, 1, 0.5]);
  const secondCaptionOpacity = useTransform(scrollYProgress, [0.46, 0.56, 0.8, 0.92], [0.5, 1, 1, 0.72]);

  return (
    <section
      ref={trackRef}
      id="architectural-elevation"
      aria-labelledby="architectural-elevation-heading"
      className={
        prefersReduced
          ? 'border-b border-border-hairline bg-ivory-brand py-12 sm:py-16'
          : 'relative border-b border-border-hairline bg-ivory-brand lg:min-h-[165vh]'
      }
    >
      <div
        className={
          prefersReduced
            ? ''
            : 'py-10 sm:py-14 lg:sticky lg:top-20 lg:flex lg:min-h-[82vh] lg:items-center lg:py-8'
        }
      >
        <Container className="w-full space-y-6 lg:space-y-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Synchronized editorial typography */}
            <div className="space-y-6 lg:col-span-4">
              <p className="text-caption font-semibold uppercase tracking-[0.16em] text-gold-ink">
                {isTelugu
                  ? 'తిరుపతి · ప్రధాన ప్రవేశం'
                  : 'TIRUPATI · MAIN ENTRANCE'}
              </p>

              <motion.div
                style={prefersReduced ? undefined : { opacity: firstCaptionOpacity }}
                className="space-y-2"
              >
                <h2
                  id="architectural-elevation-heading"
                  className="font-heading text-heading font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu ? 'ఎలైట్ హాస్పిటల్‌కు స్వాగతం.' : 'Welcome to Elite Hospital.'}
                </h2>
                <p className="text-body text-ink-secondary">
                  {isTelugu
                    ? "రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతిలోని మా ఆసుపత్రి ప్రాంగణం."
                    : "Serving patients and families at Reddy and Reddy's Colony, Tirupati."}
                </p>
              </motion.div>

              <motion.div
                style={prefersReduced ? undefined : { opacity: secondCaptionOpacity }}
                className="space-y-2 border-t border-border-hairline pt-4"
              >
                <p className="font-heading text-title-sm font-semibold text-emerald-brand">
                  {isTelugu ? 'సంరక్షణ ఇక్కడ మొదలవుతుంది.' : 'Care begins here.'}
                </p>
                <p className="text-body-sm text-ink-secondary">
                  {isTelugu
                    ? 'మా తిరుపతి రిసెప్షన్ మరియు వైద్య బృందం నుండి ఆప్యాయమైన స్వాగతం.'
                    : 'A warm welcome from our Tirupati reception desk and patient care team.'}
                </p>
              </motion.div>

              <div className="pt-1">
                <Link
                  href="/appointments"
                  className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
                >
                  <span>
                    {isTelugu ? 'సంప్రదింపు సమయం అభ్యర్థించండి' : 'Request a Consultation'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Pinned scroll-scrubbed Canvas photographic sequence */}
            <div className="lg:col-span-8">
              <div className="overflow-hidden rounded-editorial bg-navy-brand">
                <ScrollScrubbedPhotoCanvas
                  frames={frames}
                  width={840}
                  height={520}
                  progress={scrollYProgress}
                  isInViewActive={inView}
                  prefersReducedMotion={prefersReduced}
                  posterSrc={`/images/hospital-cinematic/sequences/arrival/frame-024.webp?v=${CINEMATIC_MEDIA_VERSION}`}
                  posterAlt={
                    isTelugu
                      ? 'ఎలైట్ హాస్పిటల్ ప్రధాన ప్రవేశ నామఫలకం మరియు నీడ కప్పు వాస్తవ ఫోటో'
                      : 'Real entrance signage and striped awning of Elite Hospital in Tirupati'
                  }
                  className="aspect-[840/520] w-full"
                />
              </div>
              <p className="mt-2.5 text-micro text-ink-muted">
                {isTelugu
                  ? 'ఎలైట్ హాస్పిటల్ ప్రధాన ప్రవేశం · రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి.'
                  : "Elite Hospital Main Entrance · Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati."}
              </p>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
