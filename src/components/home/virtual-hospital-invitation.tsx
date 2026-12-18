'use client';

import Link from 'next/link';
import { ArrowRight, Calendar, Compass, Film, Footprints } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { CinematicChapterReveal } from '@/components/shared/motion-primitives';
import { Container } from '@/components/ui/container';
import { SignatureEditorialLine } from '@/components/ui/editorial';

/**
 * Chapter 08 — Interactive 3D Virtual Hospital & Cinematic Film Invitation:
 * Invites patients to watch the real-time Cinematic 3D Film or explore
 * interactively on /virtual-tour without loading Three.js on the homepage bundle.
 */
export function VirtualHospitalInvitation() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const modes = [
    {
      key: 'film',
      icon: Film,
      title: isTelugu ? 'సినిమాటిక్ 3D ఫిల్మ్ (Cinematic 3D Film)' : 'Guided Cinematic 3D Film',
      desc: isTelugu
        ? 'ముందు భవనం, ప్రవేశం, కారిడార్, దిగువ మార్గం మరియు వార్డ్‌ను చూపే ఆటోమేటిక్ 3D కెమెరా ప్రదర్శన.'
        : 'Real-time 6-chapter architectural film with play, pause, resume, replay, and chapter controls.',
    },
    {
      key: 'orbit',
      icon: Compass,
      title: isTelugu ? 'ఆర్బిట్ పరిశీలన (Orbit Explore)' : 'Orbit Inspection Mode',
      desc: isTelugu
        ? 'నాలుగు నిర్ధారిత ఆసుపత్రి విభాగాల మధ్య స్వేచ్ఛగా మారుతూ ప్రతి దృశ్యాన్ని పరిశీలించండి.'
        : 'Switch freely between the reconstructed facade, waiting corridor, lower passage, and ward.',
    },
    {
      key: 'walk',
      icon: Footprints,
      title: isTelugu ? 'ఫస్ట్-పర్సన్ నడక (First-Person Walk)' : 'Controlled First-Person Walk',
      desc: isTelugu
        ? 'డెస్క్‌టాప్ కీబోర్డ్ లేదా మొబైల్ టచ్ నియంత్రణలతో నిర్ధారిత ప్రదేశాల్లో సురక్షితంగా నడవండి.'
        : 'Walk safely within verified navigable zones using desktop keyboard controls or mobile touch pads.',
    },
  ];

  return (
    <section
      id="virtual-hospital-invitation"
      aria-labelledby="virtual-invitation-heading"
      className="border-b border-border-hairline bg-navy-brand py-12 text-clinical-white sm:py-16 lg:py-20"
    >
      <Container>
        <CinematicChapterReveal>
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-5 lg:col-span-6">
              <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-brand">
                <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                <span>
                  {isTelugu
                    ? 'వర్చువల్ 3D హాస్పిటల్ టూర్'
                    : 'VIRTUAL HOSPITAL TOUR'}
                </span>
              </div>

              <h2
                id="virtual-invitation-heading"
                className="font-heading text-heading font-semibold tracking-tight text-clinical-white"
              >
                {isTelugu
                  ? 'సినిమాటిక్ 3D ఫిల్మ్ చూడండి లేదా మీ స్వంతంగా అన్వేషించండి.'
                  : 'Experience the hospital in a guided film or walk through yourself.'}
              </h2>

              <p className="max-w-reading text-body-lg text-clinical-white/85">
                {isTelugu
                  ? 'మా ప్రత్యేక 3D వర్చువల్ టూర్ పేజీలో ఆసుపత్రి భవనం మరియు కారిడార్‌లను గైడెడ్ సినిమాటిక్ ఫిల్మ్‌గా చూడవచ్చు లేదా ఆర్బిట్ మరియు నడక మోడ్‌లలో అన్వేషించవచ్చు.'
                  : 'Take a guided architectural tour through our dedicated 3D film mode or step through verified areas interactively at your own pace.'}
              </p>

              <SignatureEditorialLine width="md" />

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/virtual-tour?mode=cinematic"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-editorial bg-gold-brand px-5 py-3 text-body-sm font-semibold text-navy-brand transition-colors hover:bg-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand focus-visible:ring-offset-2 focus-visible:ring-offset-navy-brand"
                >
                  <Film className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'సినిమాటిక్ 3D ఫిల్మ్ చూడండి' : 'Watch Cinematic Film'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <Link
                  href="/virtual-tour?mode=interactive"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-editorial border border-clinical-white/25 bg-emerald-brand px-5 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:border-gold-brand hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
                >
                  <Compass className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'ఇంటరాక్టివ్ 3D అన్వేషణ' : 'Explore Interactive 3D'}
                  </span>
                </Link>

                <NavigationAction
                  routeKey="appointments"
                  href="/appointments"
                  label={dict.common.bookConsultation}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-editorial border border-clinical-white/25 bg-emerald-deep/40 px-4 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:border-gold-brand hover:bg-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
                >
                  <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>{dict.common.bookConsultation}</span>
                </NavigationAction>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:col-span-6">
              {modes.map((mode) => {
                const Icon = mode.icon;
                return (
                  <div
                    key={mode.key}
                    className="rounded-editorial border border-clinical-white/15 bg-clinical-white/5 p-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial bg-emerald-brand text-gold-brand">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-heading text-title-sm font-semibold text-clinical-white">
                          {mode.title}
                        </h3>
                        <p className="text-body-sm text-clinical-white/80">{mode.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CinematicChapterReveal>
      </Container>
    </section>
  );
}
