'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform } from 'motion/react';
import { Calendar, Film, Phone, UserSearch } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { CINEMATIC_MEDIA_VERSION } from '@/content/cinematic-media';
import { NavigationAction } from '@/components/layout/navigation-action';
import {
  ScrollScrubbedPhotoCanvas,
  buildSequenceFramePaths,
  computeSequenceFrameIndex,
} from '@/components/shared/scroll-scrubbed-canvas';
import { Container } from '@/components/ui/container';

const OPENING_FRAME_COUNT = 20;
const INTRO_DURATION_MS = 2300;

/**
 * Scene 01 — Elite Hospital Reveal:
 * One-screen architectural photographic sequence on an obsidian-emerald stage.
 * Opens tightly on the real Elite Hospital signage, executes a skippable ~2.3s
 * pullback across 20 calibrated WebP frames into the sunlit 3-story facade,
 * and seamlessly reverses/scrubs when scrolling without ever locking scroll.
 */
export function SignatureHero() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const prefersReduced = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);

  const frames = useMemo(
    () =>
      buildSequenceFramePaths(
        '/images/hospital-cinematic/sequences/opening',
        OPENING_FRAME_COUNT,
        CINEMATIC_MEDIA_VERSION,
      ),
    [],
  );

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const [introDone, setIntroDone] = useState(false);
  const [introFrameIdx, setIntroFrameIdx] = useState(
    prefersReduced ? OPENING_FRAME_COUNT - 1 : 0,
  );

  // Brief ~2.3s skippable introductory pullback from signage detail -> architectural whole;
  // scrolling interrupts immediately and yields control deterministically to scroll position.
  useEffect(() => {
    if (prefersReduced) {
      setIntroDone(true);
      setIntroFrameIdx(OPENING_FRAME_COUNT - 1);
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;
    let cancelled = false;

    const unsubScroll = scrollYProgress.on('change', (v) => {
      if (v > 0.02 && !cancelled) {
        cancelled = true;
        setIntroDone(true);
      }
    });

    const step = (now: number) => {
      if (cancelled) return;
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / INTRO_DURATION_MS);
      const nextIdx = computeSequenceFrameIndex(progress, OPENING_FRAME_COUNT);
      setIntroFrameIdx(nextIdx);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setIntroDone(true);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      cancelled = true;
      unsubScroll();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReduced, scrollYProgress]);

  const [scrollFrameIdx, setScrollFrameIdx] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!introDone || prefersReduced) {
      setScrollFrameIdx(undefined);
      return;
    }
    const unsub = scrollYProgress.on('change', (val) => {
      // Once intro finishes at the full upper facade (1.0), scrolling reverses downward to signage (0.0)
      const reversedIdx = computeSequenceFrameIndex(1 - Math.min(1, val * 1.15), OPENING_FRAME_COUNT);
      setScrollFrameIdx(reversedIdx);
    });
    return () => unsub();
  }, [introDone, prefersReduced, scrollYProgress]);

  const headlineY = useTransform(scrollYProgress, [0, 1], [0, -24]);
  const activeFrameIndex = prefersReduced
    ? OPENING_FRAME_COUNT - 1
    : introDone && typeof scrollFrameIdx === 'number'
      ? scrollFrameIdx
      : introFrameIdx;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="homepage-hero-heading"
      data-opening-sequence-frame={activeFrameIndex}
      className="relative overflow-hidden border-b border-clinical-white/10 bg-[#0B2226] text-clinical-white lg:flex lg:min-h-[78svh] lg:items-center"
    >
      {/* Mobile photographic Canvas opening (compact framed architectural visual above text) */}
      <div className="relative aspect-[16/10] max-h-[340px] w-full lg:hidden">
        <ScrollScrubbedPhotoCanvas
          frames={frames}
          width={784}
          height={560}
          manualIndex={activeFrameIndex}
          prefersReducedMotion={prefersReduced}
          posterSrc={
            prefersReduced
              ? `/images/hospital-cinematic/sequences/opening/frame-020.webp?v=${CINEMATIC_MEDIA_VERSION}`
              : `/images/hospital-cinematic/sequences/opening/frame-001.webp?v=${CINEMATIC_MEDIA_VERSION}`
          }
          posterAlt={
            isTelugu
              ? 'తిరుపతి ఎలైట్ హాస్పిటల్ భవనం ముందు భాగపు పునరుద్ధరించబడిన దృశ్యం'
              : 'AI-restored architectural exterior view of Elite Hospital, Tirupati'
          }
          priority
          className="h-full w-full"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B2226] to-transparent"
        />
      </div>

      {/* Desktop architectural Canvas stage occupying right 66% for prominent visual presence */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:absolute lg:inset-y-0 lg:right-0 lg:block lg:w-[66%]"
      >
        <ScrollScrubbedPhotoCanvas
          frames={frames}
          width={784}
          height={560}
          manualIndex={activeFrameIndex}
          prefersReducedMotion={prefersReduced}
          posterSrc={
            prefersReduced
              ? `/images/hospital-cinematic/sequences/opening/frame-020.webp?v=${CINEMATIC_MEDIA_VERSION}`
              : `/images/hospital-cinematic/sequences/opening/frame-001.webp?v=${CINEMATIC_MEDIA_VERSION}`
          }
          posterAlt={
            isTelugu
              ? 'తిరుపతి ఎలైట్ హాస్పిటల్ భవనం ముందు భాగపు పునరుద్ధరించబడిన దృశ్యం'
              : 'AI-restored architectural exterior view of Elite Hospital, Tirupati'
          }
          priority
          className="h-full w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B2226] via-[#0B2226]/22 via-18% to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0B2226] to-transparent" />
      </div>

      <Container className="relative z-10 py-6 sm:py-8 lg:py-12">
        <motion.div
          style={prefersReduced ? undefined : { y: headlineY, willChange: 'transform' }}
          className="max-w-[520px] space-y-3.5"
        >
          <div className="inline-flex items-center gap-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-gold-brand sm:text-[0.75rem]">
            <span className="h-px w-7 bg-gold-brand" aria-hidden="true" />
            <span>{HOMEPAGE_COPY.hero.eyebrow[locale]}</span>
          </div>

          <h1
            id="homepage-hero-heading"
            className="font-heading text-[2rem] font-semibold leading-[1.15] tracking-tight text-clinical-white sm:text-[2.625rem] lg:text-[3.25rem]"
          >
            {HOMEPAGE_COPY.hero.headline[locale]}
          </h1>

          <p className="font-heading text-[1rem] font-medium leading-[1.4] tracking-wide text-gold-brand sm:text-[1.0625rem]">
            {isTelugu
              ? `${HOSPITAL_CONFIG.teluguName} · ${HOSPITAL_CONFIG.tagline.te}`
              : `${HOSPITAL_CONFIG.brandName} · ${HOSPITAL_CONFIG.tagline.en}`}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
            <NavigationAction
              routeKey="appointments"
              href="/appointments"
              label={dict.common.bookConsultation}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial bg-gold-brand px-4 py-2 text-[0.875rem] font-semibold text-navy-brand transition-colors hover:bg-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand sm:px-5"
            >
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{dict.common.bookConsultation}</span>
            </NavigationAction>

            <NavigationAction
              routeKey="doctors"
              href="/doctors"
              label={dict.common.findDoctor}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial border border-clinical-white/25 bg-clinical-white/10 px-4 py-2 text-[0.875rem] font-semibold text-clinical-white backdrop-blur-sm transition-colors hover:border-gold-brand hover:bg-clinical-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand sm:px-5"
            >
              <UserSearch className="h-4 w-4 shrink-0 text-gold-brand" aria-hidden="true" />
              <span>{dict.common.findDoctor}</span>
            </NavigationAction>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1.5 text-[0.8125rem] text-clinical-white/80">
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-gold-brand underline-offset-4 hover:underline"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
            </a>

            <Link
              href="/virtual-tour?mode=cinematic"
              className="inline-flex min-h-[36px] items-center gap-1.5 text-clinical-white/80 underline-offset-4 hover:text-gold-brand hover:underline"
            >
              <Film className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
              <span>
                {isTelugu ? '3D వర్చువల్ హాస్పిటల్' : 'Virtual 3D Tour'}
              </span>
            </Link>

            {!introDone && !prefersReduced && (
              <button
                type="button"
                onClick={() => {
                  setIntroFrameIdx(OPENING_FRAME_COUNT - 1);
                  setIntroDone(true);
                }}
                className="min-h-[36px] text-clinical-white/70 underline-offset-4 hover:text-clinical-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
              >
                {isTelugu ? 'ప్రారంభ యానిమేషన్ దాటవేయండి' : 'Skip intro'}
              </button>
            )}
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
