'use client';

import Link from 'next/link';
import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Compass, Eye, Film } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';
import { ARCHITECTURAL_EVIDENCE_ZONES } from '../data/architectural-evidence';
import { VirtualTourSceneShell } from '../scene/virtual-tour-scene-shell';
import type {
  ArchitecturalZoneId,
  VirtualTourExperienceMode,
  VirtualTourViewMode,
} from '../types';
import { VirtualTourFallback } from './virtual-tour-fallback';

interface CanvasErrorBoundaryProps {
  readonly children: ReactNode;
  readonly onError: () => void;
}

class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  { hasError: boolean }
> {
  override state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    this.props.onError();
  }

  override render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export interface VirtualTourExperienceProps {
  readonly webglAvailable: boolean;
  readonly prefersReducedMotion: boolean;
}

export function VirtualTourExperience({
  webglAvailable,
  prefersReducedMotion,
}: VirtualTourExperienceProps) {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';

  const [activeZoneId, setActiveZoneId] = useState<ArchitecturalZoneId>(
    ARCHITECTURAL_EVIDENCE_ZONES[0]!.id,
  );
  const [viewMode, setViewMode] = useState<VirtualTourViewMode>(
    webglAvailable && !prefersReducedMotion ? '3d' : '2d-reference',
  );
  const [experienceMode, setExperienceMode] = useState<VirtualTourExperienceMode>('interactive');
  const [cinematicAutoplay, setCinematicAutoplay] = useState(false);
  const [hasCanvasError, setHasCanvasError] = useState(false);
  const [retrySeed, setRetrySeed] = useState(0);
  const [resetCounter, setResetCounter] = useState(0);
  const hasManualViewChoiceRef = useRef(false);

  // Sync reduced-motion preference unless visitor explicitly chose a tab
  useEffect(() => {
    if (prefersReducedMotion && !hasManualViewChoiceRef.current) {
      setViewMode('2d-reference');
      setCinematicAutoplay(false);
    }
  }, [prefersReducedMotion]);

  // Sync optional `?mode=cinematic` or `?mode=interactive` entry links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const requestedMode = new URLSearchParams(window.location.search).get('mode');
    if (requestedMode === 'cinematic' && webglAvailable) {
      hasManualViewChoiceRef.current = true;
      setViewMode('3d');
      setExperienceMode('cinematic');
      setCinematicAutoplay(!prefersReducedMotion);
    } else if (requestedMode === 'interactive' && webglAvailable) {
      hasManualViewChoiceRef.current = true;
      setViewMode('3d');
      setExperienceMode('interactive');
      setCinematicAutoplay(false);
    }
  }, [webglAvailable, prefersReducedMotion]);

  const handleSelectCinematic = useCallback(() => {
    if (!webglAvailable || hasCanvasError) return;
    hasManualViewChoiceRef.current = true;
    setViewMode('3d');
    setExperienceMode('cinematic');
    setCinematicAutoplay(!prefersReducedMotion);
  }, [webglAvailable, hasCanvasError, prefersReducedMotion]);

  const handleSelectInteractive = useCallback(() => {
    if (!webglAvailable || hasCanvasError) return;
    hasManualViewChoiceRef.current = true;
    setViewMode('3d');
    setExperienceMode('interactive');
    setCinematicAutoplay(false);
  }, [webglAvailable, hasCanvasError]);

  const handleRetry3d = useCallback(() => {
    setHasCanvasError(false);
    setRetrySeed((s) => s + 1);
    setViewMode('3d');
  }, []);

  const handleExitCinematicToInteractive = useCallback(
    (targetZoneId: ArchitecturalZoneId) => {
      setActiveZoneId(targetZoneId);
      setCinematicAutoplay(false);
      setExperienceMode('interactive');
      setResetCounter((c) => c + 1);
    },
    [],
  );

  const activeZone =
    ARCHITECTURAL_EVIDENCE_ZONES.find((z) => z.id === activeZoneId) ??
    ARCHITECTURAL_EVIDENCE_ZONES[0]!;

  const canShow3d = webglAvailable && !hasCanvasError && viewMode === '3d';
  const isCinematicActive = canShow3d && experienceMode === 'cinematic';
  const isInteractiveActive = canShow3d && experienceMode === 'interactive';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
        <div
          role="tablist"
          aria-label={isTelugu ? 'వీక్షణ మోడ్' : 'Virtual tour experience mode'}
          className="inline-flex flex-wrap gap-1.5 rounded-editorial border border-border-hairline bg-ivory-brand p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isCinematicActive}
            disabled={!webglAvailable || hasCanvasError}
            onClick={handleSelectCinematic}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-editorial px-3.5 py-1.5 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand disabled:cursor-not-allowed disabled:opacity-50 ${
              isCinematicActive
                ? 'bg-navy-brand text-clinical-white'
                : 'text-navy-brand hover:text-emerald-brand'
            }`}
          >
            <Film className="h-4 w-4 text-gold-brand" aria-hidden="true" />
            <span>
              {isTelugu ? 'సినిమాటిక్ 3D ఫిల్మ్ చూడండి' : 'Watch Cinematic Film'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isInteractiveActive}
            disabled={!webglAvailable || hasCanvasError}
            onClick={handleSelectInteractive}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-editorial px-3.5 py-1.5 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand disabled:cursor-not-allowed disabled:opacity-50 ${
              isInteractiveActive
                ? 'bg-emerald-brand text-clinical-white'
                : 'text-navy-brand hover:text-emerald-brand'
            }`}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>
              {isTelugu
                ? 'ఇంటరాక్టివ్ 3D అన్వేషణ'
                : 'Explore Interactive 3D Hospital'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={!canShow3d}
            onClick={() => {
              hasManualViewChoiceRef.current = true;
              setViewMode('2d-reference');
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-editorial px-3.5 py-1.5 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand ${
              !canShow3d
                ? 'bg-emerald-brand text-clinical-white'
                : 'text-navy-brand hover:text-emerald-brand'
            }`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>
              {isTelugu ? '2D ఆర్కిటెక్చరల్ గైడ్' : '2D Reference Guide'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-caption text-ink-muted">
            {isTelugu
              ? 'ప్రమాణిక ఛాయాచిత్రాల ఆధారంగా మాత్రమే రూపొందించబడినది'
              : 'Grounded strictly in verified Elite Hospital photographs'}
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial border border-border-hairline bg-ivory-brand px-3 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTelugu ? 'ప్రధాన వెబ్‌సైట్' : 'Return to Website'}</span>
          </Link>
        </div>
      </div>

      {canShow3d ? (
        <div className="space-y-6">
          <CanvasErrorBoundary key={retrySeed} onError={() => setHasCanvasError(true)}>
            <VirtualTourSceneShell
              activeZone={activeZone}
              prefersReducedMotion={prefersReducedMotion}
              experienceMode={experienceMode}
              cinematicAutoplay={cinematicAutoplay}
              resetCounter={resetCounter}
              onResetCamera={() => setResetCounter((c) => c + 1)}
              onCanvasError={() => setHasCanvasError(true)}
              onCanvasRestored={() => setHasCanvasError(false)}
              onExitCinematicToInteractive={handleExitCinematicToInteractive}
              onSelectZone={setActiveZoneId}
            />
          </CanvasErrorBoundary>

          {!isCinematicActive && (
            <VirtualTourFallback
              activeZoneId={activeZoneId}
              onSelectZone={setActiveZoneId}
              reason={prefersReducedMotion ? 'reduced-motion' : '3d-active'}
            />
          )}
        </div>
      ) : (
        <VirtualTourFallback
          activeZoneId={activeZoneId}
          onSelectZone={setActiveZoneId}
          onRetry3d={webglAvailable && hasCanvasError ? handleRetry3d : undefined}
          reason={
            hasCanvasError
              ? 'error'
              : !webglAvailable
                ? 'webgl-unavailable'
                : prefersReducedMotion
                  ? 'reduced-motion'
                  : 'manual'
          }
        />
      )}
    </div>
  );
}
