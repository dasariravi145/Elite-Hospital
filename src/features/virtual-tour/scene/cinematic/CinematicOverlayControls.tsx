'use client';

import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Home,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';
import type { CinematicChapterId, CinematicChapterSpec } from '../../types';
import {
  CINEMATIC_CHAPTERS,
  TOTAL_CINEMATIC_DURATION_SECONDS,
  getCinematicChapterById,
} from './camera-paths';
import {
  type CinematicAction,
  type CinematicPlaybackState,
  getGlobalElapsedSeconds,
  getGlobalProgressRatio,
} from './playback-state';

export interface CinematicOverlayProps {
  readonly state: CinematicPlaybackState;
  readonly activeChapter: CinematicChapterSpec;
  readonly prefersReducedMotion: boolean;
  readonly dispatch: (action: CinematicAction) => void;
  readonly onSwitchToInteractive: () => void;
  readonly onReturnExterior: () => void;
}

function formatSeconds(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Unobtrusive viewport overlay shown inside the 3D viewport container ONLY
 * during transition curtains, closing chapter cards, or subtle chapter labeling.
 */
export function CinematicViewportOverlay({
  state,
  activeChapter,
  prefersReducedMotion,
  dispatch,
  onSwitchToInteractive,
  onReturnExterior,
}: CinematicOverlayProps) {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';
  const targetChapter = getCinematicChapterById(state.chapterId);

  return (
    <>
      {/* Subtle architectural chapter placard (non-blocking) */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[min(390px,calc(100%-24px))]">
        <div className="rounded-editorial border border-clinical-white/20 bg-navy-brand/85 px-3.5 py-2 text-clinical-white shadow-editorial backdrop-blur-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-brand">
            {isTelugu
              ? `అధ్యాయం 0${activeChapter.order} / 0${CINEMATIC_CHAPTERS.length}`
              : `Chapter 0${activeChapter.order} / 0${CINEMATIC_CHAPTERS.length}`}
            {prefersReducedMotion && !state.allowMotionUnderReducedPreference
              ? isTelugu
                ? ' · స్థిర వీక్షణ'
                : ' · Static Frame'
              : ''}
          </p>
          <p className="font-heading text-body-sm font-semibold leading-snug">
            {activeChapter.title[locale]}
          </p>
        </div>
      </div>

      {/* Controlled editorial cross-scene transition veil */}
      {state.status === 'transitioning' && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center bg-navy-brand/92 p-6 text-center text-clinical-white transition-opacity duration-200"
        >
          <p className="text-caption font-semibold uppercase tracking-[0.14em] text-gold-brand">
            {isTelugu
              ? `తదుపరి ప్రదేశానికి మారుతోంది · అధ్యాయం 0${targetChapter.order}`
              : `Transitioning Zone · Chapter 0${targetChapter.order}`}
          </p>
          <p className="mt-1.5 font-heading text-title-sm font-semibold">
            {targetChapter.title[locale]}
          </p>
          <p className="mt-1 max-w-md text-caption text-clinical-white/75">
            {isTelugu
              ? 'ప్రతి విభాగం స్వతంత్ర ఛాయాచిత్ర ఆధారిత నమూనా; మధ్య ఊహాత్మక కారిడార్లు చూపబడవు.'
              : 'Independent photograph-verified zone transition (no invented connecting corridors).'}
          </p>
        </div>
      )}

      {/* Initial ready veil inviting intentional playback start */}
      {state.status === 'idle' && (
        <div className="pointer-events-auto absolute inset-0 z-25 flex items-end bg-gradient-to-t from-navy-brand/85 via-navy-brand/25 to-transparent p-4 sm:p-6">
          <div className="flex w-full flex-col justify-between gap-4 rounded-panel border border-clinical-white/20 bg-navy-brand/90 p-4 text-clinical-white backdrop-blur-sm sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-brand">
                {isTelugu
                  ? `రియల్-టైమ్ 3D ఫిల్మ్ · ~${Math.round(TOTAL_CINEMATIC_DURATION_SECONDS)} సెకన్లు`
                  : `Real-Time 3D Architectural Film · ~${Math.round(TOTAL_CINEMATIC_DURATION_SECONDS)}s`}
              </p>
              <p className="font-heading text-body-sm font-semibold">
                {isTelugu
                  ? 'ప్రమాణిక ఆసుపత్రి భవనం, కారిడార్ మరియు వార్డ్ గుండా గైడెడ్ కెమెరా ప్రదర్శన'
                  : 'Guided real-time architectural camera presentation across verified zones'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => dispatch({ type: 'START_PLAY' })}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-gold-brand px-4 py-2 text-body-sm font-semibold text-navy-brand transition-colors hover:bg-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{isTelugu ? 'సినిమాటిక్ ఫిల్మ్ చూడండి' : 'Play Cinematic Film'}</span>
              </button>
              <button
                type="button"
                onClick={onSwitchToInteractive}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-clinical-white/25 px-3.5 py-2 text-caption font-semibold text-clinical-white transition-colors hover:border-gold-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
              >
                <Compass className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>{isTelugu ? 'ఇంటరాక్టివ్ అన్వేషణ' : 'Explore Interactive 3D'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chapter 06 closing frame completion card */}
      {state.status === 'completed' && (
        <div
          role="region"
          aria-label={isTelugu ? 'సినిమాటిక్ ఫిల్మ్ ముగింపు' : 'Cinematic film completed'}
          className="pointer-events-auto absolute inset-x-3 bottom-3 z-30 mx-auto max-w-2xl rounded-panel border border-clinical-white/20 bg-navy-brand/95 p-4 text-clinical-white shadow-editorial backdrop-blur-sm sm:bottom-5 sm:p-5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-brand">
            {isTelugu ? 'ప్రదర్శన పూర్తయింది' : 'Presentation Complete'}
          </p>
          <p className="mt-1 font-heading text-body-sm font-semibold sm:text-title-sm">
            {isTelugu
              ? 'మీరు ఎలైట్ హాస్పిటల్ 3D ప్రదేశాలను మీ స్వంతంగా అన్వేషించాలనుకుంటున్నారా?'
              : 'Continue exploring Elite Hospital on your own terms.'}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => dispatch({ type: 'REPLAY' })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-gold-brand px-3.5 py-2 text-caption font-semibold text-navy-brand transition-colors hover:bg-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTelugu ? 'మళ్లీ చూడండి' : 'Replay Film'}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToInteractive}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3.5 py-2 text-caption font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              <Compass className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
              <span>{isTelugu ? 'ఇంటరాక్టివ్ 3D అన్వేషించండి' : 'Explore Interactive 3D'}</span>
            </button>

            <button
              type="button"
              onClick={onReturnExterior}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial border border-clinical-white/25 px-3 py-2 text-caption font-semibold text-clinical-white transition-colors hover:border-gold-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              <span>{isTelugu ? 'బాహ్య రూపానికి తిరిగి వెళ్లండి' : 'Return to Exterior'}</span>
            </button>

            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial border border-clinical-white/20 px-3 py-2 text-caption font-semibold text-clinical-white/90 transition-colors hover:border-gold-brand hover:text-gold-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTelugu ? 'వెబ్‌సైట్‌కు తిరిగి వెళ్లండి' : 'Return to Website'}</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Docked playback transport, progress bar, accessible chapter selector,
 * reduced-motion toggle, and exit-to-interactive control beneath the 3D Canvas.
 */
export function CinematicDockedConsole({
  state,
  activeChapter,
  prefersReducedMotion,
  dispatch,
  onSwitchToInteractive,
  onReturnExterior,
}: CinematicOverlayProps) {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';

  const globalElapsed = getGlobalElapsedSeconds(state);
  const progressPercent = Math.round(getGlobalProgressRatio(state) * 100);
  const isPlaying = state.status === 'playing' || state.status === 'transitioning';
  const isStaticReduced = prefersReducedMotion && !state.allowMotionUnderReducedPreference;

  const handleChapterSelect = (chapterId: CinematicChapterId) => {
    dispatch({
      type: 'SELECT_CHAPTER',
      chapterId,
      autoplay: !isStaticReduced,
    });
  };

  return (
    <div className="space-y-3 border-t border-border-hairline bg-clinical-white px-4 py-3.5">
      {/* Progress bar */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-secondary">
          <span className="inline-flex items-center gap-1.5 font-semibold text-navy-brand">
            <Film className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
            <span>{activeChapter.title[locale]}</span>
          </span>
          <span className="tabular-nums font-medium">
            {formatSeconds(globalElapsed)} / {formatSeconds(TOTAL_CINEMATIC_DURATION_SECONDS)}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label={isTelugu ? 'సినిమాటిక్ ఫిల్మ్ పురోగతి' : 'Cinematic film progress'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          className="h-1.5 w-full overflow-hidden rounded-full bg-ivory-elevated"
        >
          <div
            className="h-full bg-emerald-brand transition-[width] duration-150 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Playback controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {isPlaying ? (
            <button
              type="button"
              onClick={() => dispatch({ type: 'PAUSE' })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3.5 py-1.5 text-caption font-semibold text-clinical-white transition-colors hover:bg-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTelugu ? 'పాజ్' : 'Pause'}</span>
            </button>
          ) : state.status === 'paused' ? (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RESUME' })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3.5 py-1.5 text-caption font-semibold text-clinical-white transition-colors hover:bg-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTelugu ? 'కొనసాగించు' : 'Resume'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => dispatch({ type: state.status === 'completed' ? 'REPLAY' : 'START_PLAY' })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3.5 py-1.5 text-caption font-semibold text-clinical-white transition-colors hover:bg-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {state.status === 'completed'
                  ? isTelugu
                    ? 'మళ్లీ ప్లే చేయండి'
                    : 'Replay'
                  : isTelugu
                    ? 'ప్లే'
                    : 'Play'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => dispatch({ type: 'REPLAY' })}
            aria-label={isTelugu ? 'మొదటి నుండి మళ్లీ ప్లే చేయండి' : 'Replay film from start'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial border border-border-hairline bg-ivory-brand px-3 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTelugu ? 'రీప్లే' : 'Replay'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'PREV_CHAPTER', autoplay: !isStaticReduced })
            }
            disabled={state.chapterIndex === 0}
            aria-label={isTelugu ? 'మునుపటి అధ్యాయం' : 'Previous chapter'}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-editorial border border-border-hairline bg-ivory-brand px-2.5 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{isTelugu ? 'మునుపటి' : 'Prev'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'NEXT_CHAPTER', autoplay: !isStaticReduced })
            }
            disabled={state.chapterIndex >= CINEMATIC_CHAPTERS.length - 1}
            aria-label={isTelugu ? 'తదుపరి అధ్యాయం' : 'Next chapter'}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-editorial border border-border-hairline bg-ivory-brand px-2.5 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <span className="hidden sm:inline">{isTelugu ? 'తదుపరి' : 'Next'}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReturnExterior}
            className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-brand px-3 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            {isTelugu ? 'బాహ్య రూపానికి తిరిగి' : 'Return to Exterior'}
          </button>

          <button
            type="button"
            onClick={onSwitchToInteractive}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial border border-emerald-brand bg-sage-brand/75 px-3 py-1.5 text-caption font-semibold text-emerald-brand transition-colors hover:bg-emerald-brand hover:text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isTelugu ? 'ఇంటరాక్టివ్ మోడ్‌కు మారండి' : 'Explore Interactive 3D'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Chapter strip */}
      <nav
        aria-label={isTelugu ? 'సినిమాటిక్ ఫిల్మ్ అధ్యాయాలు' : 'Cinematic film chapters'}
        className="flex gap-1.5 overflow-x-auto pb-1"
      >
        {CINEMATIC_CHAPTERS.map((chapter) => {
          const selected = chapter.id === state.chapterId;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => handleChapterSelect(chapter.id)}
              aria-current={selected ? 'step' : undefined}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-editorial border px-2.5 py-1 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand ${
                selected
                  ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                  : 'border-border-hairline bg-ivory-brand text-navy-brand hover:border-emerald-brand'
              }`}
            >
              <span className="font-semibold">0{chapter.order}</span>
              <span>{chapter.title[locale]}</span>
            </button>
          );
        })}
      </nav>

      {/* Notices: paused by tab switch, reduced-motion static stepped tour option, evidence note */}
      <div className="space-y-1.5 border-t border-border-hairline/70 pt-2 text-caption text-ink-muted">
        {state.pausedByTabVisibility && (
          <p className="font-medium text-gold-ink">
            {isTelugu
              ? 'బ్రౌజర్ ట్యాబ్ మార్పు వల్ల ప్లేబ్యాక్ సురక్షితంగా నిలిపివేయబడింది — కొనసాగించడానికి రెజ్యూమ్ నొక్కండి.'
              : 'Playback paused automatically while the browser tab was hidden. Select Resume when ready.'}
          </p>
        )}

        {prefersReducedMotion && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-editorial bg-ivory-elevated px-3 py-2 text-navy-brand">
            <span>
              {state.allowMotionUnderReducedPreference
                ? isTelugu
                  ? 'ఈ సెషన్ కోసం మృదువైన కెమెరా చలనం ప్రారంభించబడింది.'
                  : 'Opt-in camera travel active for this session (reduced-motion setting acknowledged).'
                : isTelugu
                  ? 'తగ్గించిన కదలిక కారణంగా స్థిర అధ్యాయ ఫ్రేమ్‌లు చూపబడుతున్నాయి.'
                  : 'Static chapter framing active for reduced motion — step chapters with Next/Prev or opt in to camera motion.'}
            </span>
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'SET_ALLOW_REDUCED_MOTION_FILM',
                  allow: !state.allowMotionUnderReducedPreference,
                })
              }
              className="rounded-editorial border border-emerald-brand px-2.5 py-1 text-[11px] font-semibold text-emerald-brand hover:bg-emerald-brand hover:text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              {state.allowMotionUnderReducedPreference
                ? isTelugu
                  ? 'స్థిర ఫ్రేమ్ మోడ్‌కు తిరిగి'
                  : 'Use Static Frames'
                : isTelugu
                  ? 'కెమెరా కదలికను అనుమతించండి'
                  : 'Allow Smooth Camera Motion'}
            </button>
          </div>
        )}

        <p>{activeChapter.evidenceBoundaryNote[locale]}</p>
      </div>
    </div>
  );
}
