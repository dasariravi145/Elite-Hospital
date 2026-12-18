'use client';

import { type ComponentRef, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  DoorOpen,
  Footprints,
  Info,
  MousePointer,
  X,
} from 'lucide-react';
import * as THREE from 'three';
import { VIRTUAL_TOUR_CONFIG } from '../config/tour-config';
import { ARCHITECTURAL_EVIDENCE_ZONES } from '../data/architectural-evidence';
import {
  getInteractionById,
  getInteractionsForModule,
} from '../data/interactions';
import type {
  ArchitecturalEvidenceZone,
  ArchitecturalZoneId,
  NavigationMode,
  SceneInteractionId,
  SceneModuleKey,
  VirtualTourExperienceMode,
} from '../types';
import { CinematicCameraRig } from './cinematic/CinematicCameraRig';
import {
  CinematicDockedConsole,
  CinematicViewportOverlay,
} from './cinematic/CinematicOverlayControls';
import { getCinematicChapterById } from './cinematic/camera-paths';
import {
  cinematicReducer,
  createInitialCinematicState,
} from './cinematic/playback-state';
import { getSceneModulePlaceholder } from './modules';
import { ExteriorFacadeScene } from './modules/exterior-facade/ExteriorFacadeScene';
import {
  EXTERIOR_CAMERA_LIMITS,
  EXTERIOR_PROPORTIONS,
} from './modules/exterior-facade/constants';
import { LowerCorridorScene } from './modules/lower-corridor/LowerCorridorScene';
import {
  LOWER_CORRIDOR_CAMERA_LIMITS,
  LOWER_CORRIDOR_PROPORTIONS,
} from './modules/lower-corridor/constants';
import { PatientWardScene } from './modules/patient-ward/PatientWardScene';
import {
  PATIENT_WARD_CAMERA_LIMITS,
  PATIENT_WARD_PROPORTIONS,
} from './modules/patient-ward/constants';
import { WaitingCorridorScene } from './modules/waiting-corridor/WaitingCorridorScene';
import {
  WAITING_CORRIDOR_CAMERA_LIMITS,
  WAITING_CORRIDOR_PROPORTIONS,
} from './modules/waiting-corridor/constants';
import {
  FirstPersonController,
  type TouchMoveVector,
} from './navigation/FirstPersonController';

export interface VirtualTourSceneShellProps {
  readonly activeZone: ArchitecturalEvidenceZone;
  readonly prefersReducedMotion: boolean;
  readonly experienceMode?: VirtualTourExperienceMode;
  readonly cinematicAutoplay?: boolean;
  readonly resetCounter?: number;
  readonly onCanvasError?: () => void;
  readonly onCanvasRestored?: () => void;
  readonly onResetCamera?: () => void;
  readonly onExitCinematicToInteractive?: (zoneId: ArchitecturalZoneId) => void;
  readonly onSelectZone?: (zoneId: ArchitecturalZoneId) => void;
}

function ShadowMapToggle({ enabled }: { readonly enabled: boolean }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.shadowMap.enabled = enabled;
    gl.shadowMap.needsUpdate = true;
  }, [gl, enabled]);
  return null;
}

function detectInitialBalancedTier(prefersReducedMotion: boolean): boolean {
  if (typeof window === 'undefined') {
    return prefersReducedMotion;
  }
  const compact = window.innerWidth < 640;
  const lowThreads =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;
  return prefersReducedMotion || compact || lowThreads;
}

function TourCameraRig({
  activeZone,
  prefersReducedMotion,
  resetCounter,
}: {
  readonly activeZone: ArchitecturalEvidenceZone;
  readonly prefersReducedMotion: boolean;
  readonly resetCounter: number;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const isAnimating = useRef(false);

  const isWaitingCorridor = activeZone.sceneModuleKey === 'waiting-corridor';
  const isLowerCorridor = activeZone.sceneModuleKey === 'lower-passage';
  const isPatientWard = activeZone.sceneModuleKey === 'patient-ward';
  const limits = isWaitingCorridor
    ? WAITING_CORRIDOR_CAMERA_LIMITS
    : isLowerCorridor
      ? LOWER_CORRIDOR_CAMERA_LIMITS
      : isPatientWard
        ? PATIENT_WARD_CAMERA_LIMITS
        : EXTERIOR_CAMERA_LIMITS;

  const preset = activeZone.cameraPreset;

  useEffect(() => {
    desiredPos.current.set(...preset.position);
    desiredTarget.current.set(...preset.target);

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
    }

    if (prefersReducedMotion) {
      camera.position.copy(desiredPos.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTarget.current);
        controlsRef.current.update();
      }
      isAnimating.current = false;
    } else {
      isAnimating.current = true;
    }
  }, [preset.position, preset.target, preset.fov, prefersReducedMotion, resetCounter, camera]);

  useFrame((_, delta) => {
    if (!isAnimating.current || !controlsRef.current) {
      return;
    }
    const alpha = 1 - Math.exp(-5.5 * Math.min(delta, 0.1));
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.03 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.03
    ) {
      camera.position.copy(desiredPos.current);
      controlsRef.current.target.copy(desiredTarget.current);
      controlsRef.current.update();
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!prefersReducedMotion}
      dampingFactor={0.08}
      enablePan={false}
      minAzimuthAngle={limits.minAzimuthAngle}
      maxAzimuthAngle={limits.maxAzimuthAngle}
      minPolarAngle={limits.minPolarAngle}
      maxPolarAngle={limits.maxPolarAngle}
      minDistance={limits.minDistance}
      maxDistance={limits.maxDistance}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}

/**
 * Accessible touch & pointer D-pad allowing visitors on mobile phones (or
 * desktop without a keyboard) to walk cleanly inside bounded first-person zones.
 */
function InteractionProximityMonitor({
  sceneModuleKey,
  onNearbyChange,
}: {
  readonly sceneModuleKey: SceneModuleKey;
  readonly onNearbyChange: (id: SceneInteractionId | null) => void;
}) {
  const { camera } = useThree();
  const lastNearbyRef = useRef<SceneInteractionId | null>(null);
  const targetVec = useRef(new THREE.Vector3());

  useFrame(() => {
    const items = getInteractionsForModule(sceneModuleKey);
    let nearestId: SceneInteractionId | null = null;
    let nearestDist = Infinity;

    for (const item of items) {
      targetVec.current.set(...item.worldPosition);
      const dist = camera.position.distanceTo(targetVec.current);
      if (dist <= item.proximityRadius && dist < nearestDist) {
        nearestDist = dist;
        nearestId = item.id;
      }
    }

    if (nearestId !== lastNearbyRef.current) {
      lastNearbyRef.current = nearestId;
      onNearbyChange(nearestId);
    }
  });

  useEffect(() => {
    lastNearbyRef.current = null;
    onNearbyChange(null);
  }, [sceneModuleKey, onNearbyChange]);

  return null;
}

function FirstPersonTouchPad({
  touchMoveRef,
}: {
  readonly touchMoveRef: React.MutableRefObject<TouchMoveVector>;
}) {
  const stopMove = useCallback(() => {
    touchMoveRef.current.forward = 0;
    touchMoveRef.current.strafe = 0;
  }, [touchMoveRef]);

  const setMove = useCallback(
    (forward: number, strafe: number, e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      touchMoveRef.current.forward = forward;
      touchMoveRef.current.strafe = strafe;
    },
    [touchMoveRef],
  );

  const btnClass =
    'flex h-11 w-11 select-none touch-none items-center justify-center rounded-editorial border border-clinical-white/25 bg-navy-brand/80 text-clinical-white shadow-editorial backdrop-blur-sm active:bg-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand';

  return (
    <div
      className="pointer-events-auto absolute bottom-3 left-3 z-20 grid grid-cols-3 gap-1.5"
      role="group"
      aria-label="First-person movement controls"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div />
      <button
        type="button"
        aria-label="Move forward"
        className={btnClass}
        onPointerDown={(e) => setMove(1, 0, e)}
        onPointerUp={stopMove}
        onPointerCancel={stopMove}
        onPointerLeave={stopMove}
      >
        <ArrowUp className="h-5 w-5" aria-hidden="true" />
      </button>
      <div />

      <button
        type="button"
        aria-label="Strafe left"
        className={btnClass}
        onPointerDown={(e) => setMove(0, -1, e)}
        onPointerUp={stopMove}
        onPointerCancel={stopMove}
        onPointerLeave={stopMove}
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Move backward"
        className={btnClass}
        onPointerDown={(e) => setMove(-1, 0, e)}
        onPointerUp={stopMove}
        onPointerCancel={stopMove}
        onPointerLeave={stopMove}
      >
        <ArrowDown className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Strafe right"
        className={btnClass}
        onPointerDown={(e) => setMove(0, 1, e)}
        onPointerUp={stopMove}
        onPointerCancel={stopMove}
        onPointerLeave={stopMove}
      >
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Isolated React Three Fiber `<Canvas>` host rendering the photographically
 * verified scenes of Elite Hospital, Tirupati, with Orbit inspection and
 * bounded First-Person exploration.
 *
 * Uses strictly procedural textures, geometry, and offline Lightformer reflections
 * (zero external HDRI/CDN requests, zero WASM/Draco decoders).
 */
export function VirtualTourSceneShell({
  activeZone,
  prefersReducedMotion,
  experienceMode = 'interactive',
  cinematicAutoplay = false,
  resetCounter = 0,
  onCanvasError,
  onCanvasRestored,
  onResetCamera,
  onExitCinematicToInteractive,
  onSelectZone,
}: VirtualTourSceneShellProps) {
  const isCinematicMode = experienceMode === 'cinematic';
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const touchMoveRef = useRef<TouchMoveVector>({ forward: 0, strafe: 0 });

  const [navMode, setNavMode] = useState<NavigationMode>('orbit');
  const [localResetCounter, setLocalResetCounter] = useState(0);
  const [pointerLockSignal, setPointerLockSignal] = useState(0);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [pointerLockError, setPointerLockError] = useState<string | null>(null);

  const [slidingDoorOpen, setSlidingDoorOpen] = useState(false);
  const [activeInteractionId, setActiveInteractionId] = useState<SceneInteractionId | null>(null);
  const [hoveredInteractionId, setHoveredInteractionId] = useState<SceneInteractionId | null>(null);
  const [nearbyInteractionId, setNearbyInteractionId] = useState<SceneInteractionId | null>(null);

  const [cinematicState, dispatchCinematic] = useReducer(
    cinematicReducer,
    undefined,
    () =>
      createInitialCinematicState({
        autoplay: cinematicAutoplay && !prefersReducedMotion,
      }),
  );
  const activeCinematicChapter = getCinematicChapterById(cinematicState.chapterId);
  const [renderedCinematicZoneId, setRenderedCinematicZoneId] = useState<ArchitecturalZoneId>(
    activeCinematicChapter.zoneId,
  );
  const prevExperienceModeRef = useRef<VirtualTourExperienceMode>(experienceMode);
  const [isBalancedQuality] = useState<boolean>(() =>
    detectInitialBalancedTier(prefersReducedMotion),
  );
  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const webglCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      webglCleanupRef.current?.();
      webglCleanupRef.current = null;
      canvasDomRef.current = null;
    };
  }, []);

  // Enforce strict single-camera & clean input state whenever switching to/from Cinematic Film mode
  useEffect(() => {
    const prev = prevExperienceModeRef.current;
    prevExperienceModeRef.current = experienceMode;
    if (prev === experienceMode) {
      return;
    }

    touchMoveRef.current.forward = 0;
    touchMoveRef.current.strafe = 0;
    setPointerLockError(null);
    setActiveInteractionId(null);
    setHoveredInteractionId(null);
    setNearbyInteractionId(null);
    setSlidingDoorOpen(false);
    document.body.style.cursor = 'auto';

    if (typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore browser exitPointerLock cancellation failures
      }
    }

    if (experienceMode === 'cinematic') {
      setRenderedCinematicZoneId(getCinematicChapterById('ch1-exterior-establishing').zoneId);
      dispatchCinematic({ type: 'RESET_TO_IDLE' });
      if (cinematicAutoplay && !prefersReducedMotion) {
        dispatchCinematic({ type: 'START_PLAY' });
      }
    } else {
      dispatchCinematic({ type: 'PAUSE' });
      setLocalResetCounter((c) => c + 1);
    }
  }, [experienceMode, cinematicAutoplay, prefersReducedMotion]);

  // Synchronize safe zone fade-out -> zone switch -> fade-in during cinematic chapter transitions
  useEffect(() => {
    if (!isCinematicMode || cinematicState.status !== 'transitioning') {
      return;
    }
    const targetZoneId = activeCinematicChapter.zoneId;
    const nonce = cinematicState.transitionNonce;
    let cancelled = false;
    let rafId = 0;

    const swapTimer = window.setTimeout(() => {
      if (cancelled) return;
      setRenderedCinematicZoneId(targetZoneId);
      onSelectZone?.(targetZoneId);

      rafId = window.requestAnimationFrame(() => {
        if (cancelled) return;
        dispatchCinematic({ type: 'TRANSITION_COMPLETE', nonce });
      });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(swapTimer);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [
    isCinematicMode,
    cinematicState.status,
    cinematicState.transitionNonce,
    activeCinematicChapter.zoneId,
    onSelectZone,
  ]);

  // Direct scene sync when chapter switches within the same sceneModuleKey (no curtain needed)
  useEffect(() => {
    if (isCinematicMode && cinematicState.status !== 'transitioning') {
      setRenderedCinematicZoneId(activeCinematicChapter.zoneId);
    }
  }, [isCinematicMode, cinematicState.status, activeCinematicChapter.zoneId]);

  // Pause cinematic playback safely if visitor switches away from browser tab
  useEffect(() => {
    if (!isCinematicMode) {
      return;
    }
    const onVisibilityChange = () => {
      if (document.hidden) {
        dispatchCinematic({ type: 'TAB_HIDDEN' });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isCinematicMode]);

  const effectiveZone = isCinematicMode
    ? ARCHITECTURAL_EVIDENCE_ZONES.find((z) => z.id === renderedCinematicZoneId) ?? activeZone
    : activeZone;

  const adaptiveDprMax = isBalancedQuality
    ? 1.15
    : VIRTUAL_TOUR_CONFIG.maxDevicePixelRatio;
  const adaptiveShadowMapSize: [number, number] = isBalancedQuality
    ? [512, 512]
    : [1024, 1024];
  const adaptiveEnvResolution = isBalancedQuality ? 32 : 64;

  const combinedResetCounter = resetCounter + localResetCounter;

  const sceneModule = getSceneModulePlaceholder(effectiveZone.sceneModuleKey);
  const sceneInteractions = getInteractionsForModule(sceneModule.key);
  const activeInteraction = getInteractionById(activeInteractionId);
  const nearbyInteraction = getInteractionById(nearbyInteractionId);
  const isWaitingCorridor = effectiveZone.sceneModuleKey === 'waiting-corridor';
  const isLowerCorridor = effectiveZone.sceneModuleKey === 'lower-passage';
  const isPatientWard = effectiveZone.sceneModuleKey === 'patient-ward';
  const isExteriorReconstructed = sceneModule.status === 'reconstructed_exterior';
  const isInteriorReconstructed = sceneModule.status === 'reconstructed_interior';

  const statusBadgeText = isExteriorReconstructed
    ? `Front Exterior Reconstruction · ${effectiveZone.confidence.toUpperCase()} Evidence`
    : isInteriorReconstructed
      ? `Photographed Interior View Only · ${effectiveZone.confidence.toUpperCase()} Evidence`
      : sceneModule.label.en;

  const statusTitleText = effectiveZone.title.en;

  const uncertaintyTooltip = isWaitingCorridor
    ? WAITING_CORRIDOR_PROPORTIONS.dimensionalUncertaintyNote
    : isLowerCorridor
      ? LOWER_CORRIDOR_PROPORTIONS.dimensionalUncertaintyNote
      : isPatientWard
        ? PATIENT_WARD_PROPORTIONS.dimensionalUncertaintyNote
        : EXTERIOR_PROPORTIONS.dimensionalUncertaintyNote;

  const handleModeSwitch = useCallback((mode: NavigationMode) => {
    touchMoveRef.current.forward = 0;
    touchMoveRef.current.strafe = 0;
    setPointerLockError(null);
    if (mode === 'orbit' && typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Safe cleanup when leaving first-person mode
      }
    }
    setNavMode(mode);
  }, []);

  // Clean interaction state when switching independent zones
  useEffect(() => {
    setActiveInteractionId(null);
    setHoveredInteractionId(null);
    setNearbyInteractionId(null);
    setSlidingDoorOpen(false);
    document.body.style.cursor = 'auto';
  }, [effectiveZone.id]);

  // Trigger nearby interaction with KeyE in interactive first-person mode, or dismiss card with Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isCinematicMode) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Escape' && activeInteractionId) {
        setActiveInteractionId(null);
        return;
      }

      if (e.code === 'KeyE' && navMode === 'first-person' && !e.ctrlKey && !e.metaKey) {
        const targetId = nearbyInteractionId ?? sceneInteractions[0]?.id ?? null;
        if (!targetId) {
          return;
        }
        e.preventDefault();
        if (targetId === 'waiting-sliding-door') {
          setSlidingDoorOpen((open) => !open);
        }
        setActiveInteractionId(targetId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.cursor = 'auto';
    };
  }, [isCinematicMode, activeInteractionId, navMode, nearbyInteractionId, sceneInteractions]);

  const handleActivateInteraction = useCallback(
    (id: SceneInteractionId) => {
      if (isCinematicMode) {
        return;
      }
      if (id === 'waiting-sliding-door') {
        setSlidingDoorOpen((open) => !open);
      }
      setActiveInteractionId(id);
    },
    [isCinematicMode],
  );

  const handleResetAll = useCallback(() => {
    touchMoveRef.current.forward = 0;
    touchMoveRef.current.strafe = 0;
    setLocalResetCounter((c) => c + 1);
    onResetCamera?.();
  }, [onResetCamera]);

  const handleProgressTick = useCallback((elapsedSeconds: number) => {
    dispatchCinematic({ type: 'UPDATE_CHAPTER_PROGRESS', elapsedSeconds });
  }, []);

  const handleChapterComplete = useCallback(() => {
    dispatchCinematic({ type: 'CHAPTER_FINISHED' });
  }, []);

  const handleSwitchToInteractive = useCallback(() => {
    const exitZone = activeCinematicChapter.zoneId;
    dispatchCinematic({ type: 'PAUSE' });
    setNavMode('orbit');
    onExitCinematicToInteractive?.(exitZone);
  }, [activeCinematicChapter.zoneId, onExitCinematicToInteractive]);

  const handleReturnExteriorFromCinematic = useCallback(() => {
    dispatchCinematic({ type: 'PAUSE' });
    setNavMode('orbit');
    onExitCinematicToInteractive?.('front-exterior-facade');
  }, [onExitCinematicToInteractive]);

  return (
    <div
      ref={viewportContainerRef}
      className="overflow-hidden rounded-panel border border-border-hairline bg-[#E8EFF3] shadow-editorial"
      data-experience-mode={isCinematicMode ? 'cinematic' : 'interactive'}
      data-cinematic-status={isCinematicMode ? cinematicState.status : 'inactive'}
      data-cinematic-chapter={isCinematicMode ? cinematicState.chapterId : 'none'}
      data-scene-module={sceneModule.key}
      data-zone-id={effectiveZone.id}
      data-nav-mode={isCinematicMode ? 'cinematic' : navMode}
      data-active-interaction={isCinematicMode ? 'none' : activeInteractionId ?? 'none'}
      data-sliding-door-open={!isCinematicMode && slidingDoorOpen ? 'true' : 'false'}
      data-pointer-locked={!isCinematicMode && isPointerLocked ? 'true' : 'false'}
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
    >
      <div
        className={`relative h-[420px] w-full sm:h-[520px] ${
          !isCinematicMode && navMode === 'first-person' ? 'touch-none' : ''
        }`}
      >
        {/* Cinematic Viewport Overlay (chapter placard, transition veil, ready banner, closing frame) */}
        {isCinematicMode && (
          <CinematicViewportOverlay
            state={cinematicState}
            activeChapter={activeCinematicChapter}
            prefersReducedMotion={prefersReducedMotion}
            dispatch={dispatchCinematic}
            onSwitchToInteractive={handleSwitchToInteractive}
            onReturnExterior={handleReturnExteriorFromCinematic}
          />
        )}

        {/* Top-left unobtrusive mode & pointer status indicator (interactive walk only) */}
        {!isCinematicMode && navMode === 'first-person' && (
          <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-navy-brand/85 px-3 py-1 text-caption font-semibold uppercase tracking-[0.06em] text-clinical-white backdrop-blur-sm">
              <Footprints className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
              <span>
                {isPointerLocked
                  ? 'First-Person · Mouse Locked (Esc to release)'
                  : 'First-Person Walk · Eye Level'}
              </span>
            </span>
          </div>
        )}

        {/* Restrained first-person proximity prompt / accessible interaction info overlay */}
        {!isCinematicMode &&
          navMode === 'first-person' &&
          nearbyInteraction &&
          !activeInteraction && (
          <div className="pointer-events-auto absolute bottom-3 right-3 z-20 max-w-[230px]">
            <button
              type="button"
              onClick={() => handleActivateInteraction(nearbyInteraction.id)}
              onPointerDown={(e) => e.stopPropagation()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial border border-gold-brand/50 bg-navy-brand/90 px-3 py-1.5 text-caption font-semibold text-clinical-white shadow-editorial backdrop-blur-sm hover:bg-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              {nearbyInteraction.kind === 'sliding-door' ? (
                <DoorOpen className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              ) : (
                <Info className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              )}
              <span>Press E · {nearbyInteraction.actionLabel.en}</span>
            </button>
          </div>
        )}

        {!isCinematicMode && activeInteraction && (
          <aside
            role="region"
            aria-label={activeInteraction.title.en}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute right-3 top-3 z-30 w-[min(320px,calc(100%-24px))] rounded-panel border border-border-hairline bg-clinical-white/95 p-3.5 text-left shadow-editorial backdrop-blur-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-gold-ink">
                  Verified Reference: {activeInteraction.sourceFilename}
                </p>
                <h3 className="mt-0.5 font-heading text-body-sm font-semibold text-navy-brand">
                  {activeInteraction.title.en}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close object details"
                onClick={() => setActiveInteractionId(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-editorial border border-border-hairline bg-ivory-brand text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-caption text-ink-secondary">
              {activeInteraction.description.en}
            </p>
            <p className="mt-1.5 rounded-editorial bg-ivory-elevated p-2 text-[11px] text-ink-muted">
              {activeInteraction.boundaryNotice.en}
            </p>
            {activeInteraction.kind === 'sliding-door' && (
              <button
                type="button"
                onClick={() => setSlidingDoorOpen((open) => !open)}
                className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-editorial bg-emerald-brand px-3 py-1.5 text-caption font-semibold text-clinical-white hover:bg-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <DoorOpen className="h-4 w-4" aria-hidden="true" />
                <span>
                  {slidingDoorOpen ? 'Close Sliding Door Track' : 'Slide Door Open Along Track'}
                </span>
              </button>
            )}
          </aside>
        )}

        {/* Mobile/touch directional walk pad when exploring in interactive first-person */}
        {!isCinematicMode && navMode === 'first-person' && (
          <FirstPersonTouchPad touchMoveRef={touchMoveRef} />
        )}

        <Canvas
          shadows="soft"
          dpr={[VIRTUAL_TOUR_CONFIG.minDevicePixelRatio, adaptiveDprMax]}
          camera={{
            position: [0, 7.0, 23.2],
            fov: 42,
            near: 0.1,
            far: 120,
          }}
          gl={{
            antialias: !isBalancedQuality,
            powerPreference: 'default',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.03,
          }}
          onCreated={({ gl }) => {
            webglCleanupRef.current?.();
            canvasDomRef.current = gl.domElement;
            const onLost = (event: Event) => {
              event.preventDefault();
              onCanvasError?.();
            };
            const onRestored = () => {
              onCanvasRestored?.();
            };
            gl.domElement.addEventListener('webglcontextlost', onLost);
            gl.domElement.addEventListener('webglcontextrestored', onRestored);
            webglCleanupRef.current = () => {
              gl.domElement.removeEventListener('webglcontextlost', onLost);
              gl.domElement.removeEventListener('webglcontextrestored', onRestored);
            };
          }}
        >
          <ShadowMapToggle enabled={!isWaitingCorridor && !isLowerCorridor && !isPatientWard} />
          <color
            attach="background"
            args={[
              isWaitingCorridor
                ? '#ECE8DF'
                : isLowerCorridor
                  ? '#DCD6CD'
                  : isPatientWard
                    ? '#EAE4D5'
                    : '#E7EEF2',
            ]}
          />

          {isWaitingCorridor ? (
            <>
              <fog attach="fog" args={['#ECE8DF', 9.5, 16.5]} />
              <hemisphereLight args={['#F5F8FC', '#BEB3A6', 0.88]} />
              <pointLight position={[0.2, 2.85, 2.0]} intensity={2.7} distance={8.5} decay={1.6} color="#F7FAFF" />
              <pointLight position={[0.2, 2.85, -1.8]} intensity={2.6} distance={8.5} decay={1.6} color="#F7FAFF" />
              <pointLight position={[0.2, 2.8, -4.5]} intensity={2.3} distance={6.5} decay={1.6} color="#FFF7EA" />
              <WaitingCorridorScene
                slidingDoorOpen={!isCinematicMode && slidingDoorOpen}
                prefersReducedMotion={prefersReducedMotion}
                isDoorHighlighted={
                  !isCinematicMode &&
                  (activeInteractionId === 'waiting-sliding-door' ||
                    hoveredInteractionId === 'waiting-sliding-door' ||
                    nearbyInteractionId === 'waiting-sliding-door')
                }
                onToggleDoor={() => handleActivateInteraction('waiting-sliding-door')}
                onHoverDoor={(hovered) => {
                  if (!isCinematicMode) {
                    setHoveredInteractionId(hovered ? 'waiting-sliding-door' : null);
                  }
                }}
              />
            </>
          ) : isLowerCorridor ? (
            <>
              <fog attach="fog" args={['#DCD6CD', 8.5, 14.8]} />
              <hemisphereLight args={['#EEF4F8', '#B4A99D', 0.86]} />
              <directionalLight position={[1.5, 6.2, 6.5]} intensity={0.82} color="#FAFBFD" />
              <pointLight position={[0.05, 2.25, 0.7]} intensity={2.35} distance={7.5} decay={1.6} color="#F4F9FF" />
              <pointLight position={[0.05, 2.25, -2.1]} intensity={2.2} distance={7.5} decay={1.6} color="#F4F9FF" />
              <LowerCorridorScene
                isSignageHighlighted={
                  !isCinematicMode &&
                  (activeInteractionId === 'lower-service-signage' ||
                    hoveredInteractionId === 'lower-service-signage' ||
                    nearbyInteractionId === 'lower-service-signage')
                }
                onSelectSignage={() => handleActivateInteraction('lower-service-signage')}
                onHoverSignage={(hovered) => {
                  if (!isCinematicMode) {
                    setHoveredInteractionId(hovered ? 'lower-service-signage' : null);
                  }
                }}
              />
            </>
          ) : isPatientWard ? (
            <>
              <fog attach="fog" args={['#EAE4D5', 11.5, 18.0]} />
              <hemisphereLight args={['#F5F8FC', '#C7BFAE', 0.92]} />
              <directionalLight position={[-4.5, 2.2, 1.5]} intensity={0.58} color="#EAF3FA" />
              <pointLight position={[0, 2.85, 2.2]} intensity={2.85} distance={9.5} decay={1.6} color="#F6FAFF" />
              <pointLight position={[0, 2.85, -0.4]} intensity={2.7} distance={9.5} decay={1.6} color="#F6FAFF" />
              <pointLight position={[0, 2.85, -2.8]} intensity={2.5} distance={8.5} decay={1.6} color="#FFFDF7" />
              <PatientWardScene />
            </>
          ) : (
            <>
              <hemisphereLight args={['#ECF4FA', '#CCC3B6', 0.78]} />
              <directionalLight
                position={[9, 19, 15]}
                intensity={1.78}
                color="#FFF7EA"
                castShadow
                shadow-mapSize={adaptiveShadowMapSize}
                shadow-bias={-0.0003}
                shadow-normalBias={0.025}
                shadow-camera-left={-7.5}
                shadow-camera-right={7.5}
                shadow-camera-top={15}
                shadow-camera-bottom={-1}
                shadow-camera-near={2}
                shadow-camera-far={34}
              />
              <directionalLight position={[-10, 8, 9]} intensity={0.48} color="#D8E6F2" />
              <ExteriorFacadeScene
                activeInteractionId={isCinematicMode ? null : activeInteractionId}
                hoveredInteractionId={isCinematicMode ? null : hoveredInteractionId ?? nearbyInteractionId}
                onSelectInteraction={handleActivateInteraction}
                onHoverInteraction={(id) => {
                  if (!isCinematicMode) {
                    setHoveredInteractionId(id);
                  }
                }}
              />
            </>
          )}

          {/* Pure GPU procedural reflections — zero external HDR network requests */}
          <Environment frames={1} resolution={adaptiveEnvResolution}>
            <Lightformer
              form="rect"
              intensity={2.0}
              color="#FFFFFF"
              position={[0, 12, 12]}
              scale={[18, 6, 1]}
              target={[0, 4, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.15}
              color="#D8E8F5"
              position={[-12, 8, 8]}
              scale={[10, 10, 1]}
              target={[0, 5, 0]}
            />
            <Lightformer
              form="rect"
              intensity={0.95}
              color="#ECE4D6"
              position={[0, -6, 8]}
              scale={[20, 8, 1]}
              target={[0, 4, 0]}
            />
          </Environment>

          {/* Strict single active camera authority: Cinematic vs First-Person vs Orbit */}
          {isCinematicMode ? (
            <CinematicCameraRig
              chapter={activeCinematicChapter}
              status={cinematicState.status}
              chapterElapsedSeconds={cinematicState.chapterElapsedSeconds}
              transitionNonce={cinematicState.transitionNonce}
              prefersReducedMotion={prefersReducedMotion}
              allowMotionUnderReducedPreference={cinematicState.allowMotionUnderReducedPreference}
              onProgressTick={handleProgressTick}
              onChapterComplete={handleChapterComplete}
            />
          ) : navMode === 'first-person' ? (
            <>
              <FirstPersonController
                activeZoneId={effectiveZone.id}
                prefersReducedMotion={prefersReducedMotion}
                resetCounter={combinedResetCounter}
                viewportContainerRef={viewportContainerRef}
                touchMoveRef={touchMoveRef}
                pointerLockSignal={pointerLockSignal}
                onPointerLockChange={setIsPointerLocked}
                onPointerLockError={setPointerLockError}
              />
              <InteractionProximityMonitor
                sceneModuleKey={sceneModule.key}
                onNearbyChange={setNearbyInteractionId}
              />
            </>
          ) : (
            <TourCameraRig
              activeZone={effectiveZone}
              prefersReducedMotion={prefersReducedMotion}
              resetCounter={combinedResetCounter}
            />
          )}
        </Canvas>
      </div>

      {/* Graceful notice if browser blocks Pointer Lock (interactive walk only) */}
      {!isCinematicMode && pointerLockError && navMode === 'first-person' && (
        <div
          role="status"
          className="border-t border-border-hairline bg-ivory-elevated px-4 py-2 text-caption text-navy-brand"
        >
          {pointerLockError}
        </div>
      )}

      {/* Docked console: Cinematic Playback Console vs Interactive Exploration Strip */}
      {isCinematicMode ? (
        <CinematicDockedConsole
          state={cinematicState}
          activeChapter={activeCinematicChapter}
          prefersReducedMotion={prefersReducedMotion}
          dispatch={dispatchCinematic}
          onSwitchToInteractive={handleSwitchToInteractive}
          onReturnExterior={handleReturnExteriorFromCinematic}
        />
      ) : (
      <div className="space-y-2.5 border-t border-border-hairline bg-clinical-white px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-caption font-semibold uppercase tracking-[0.08em] text-gold-ink">
              {statusBadgeText}
            </p>
            <p className="truncate font-heading text-body-sm font-semibold text-navy-brand">
              {statusTitleText}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Orbit / First-Person navigation mode switch */}
            <div
              role="group"
              aria-label="Camera navigation mode"
              className="inline-flex rounded-editorial border border-border-hairline bg-ivory-brand p-0.5"
            >
              <button
                type="button"
                aria-pressed={navMode === 'orbit'}
                onClick={() => handleModeSwitch('orbit')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand ${
                  navMode === 'orbit'
                    ? 'bg-emerald-brand text-clinical-white'
                    : 'text-navy-brand hover:text-emerald-brand'
                }`}
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Orbit View</span>
              </button>
              <button
                type="button"
                aria-pressed={navMode === 'first-person'}
                onClick={() => handleModeSwitch('first-person')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand ${
                  navMode === 'first-person'
                    ? 'bg-emerald-brand text-clinical-white'
                    : 'text-navy-brand hover:text-emerald-brand'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                <span>First-Person Walk</span>
              </button>
            </div>

            {navMode === 'first-person' && (
              <>
                <button
                  type="button"
                  onClick={() => setPointerLockSignal((s) => s + 1)}
                  className="hidden min-h-[38px] items-center gap-1.5 rounded-editorial border border-border-hairline bg-ivory-brand px-3 py-1 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand sm:inline-flex"
                >
                  <MousePointer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isPointerLocked ? 'Mouse Locked (Esc)' : 'Lock Mouse'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('orbit')}
                  className="min-h-[38px] rounded-editorial border border-emerald-brand/35 bg-sage-brand/70 px-3 py-1 text-caption font-semibold text-emerald-brand transition-colors hover:bg-sage-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  Exit Walk
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleResetAll}
              className="min-h-[38px] rounded-editorial border border-border-hairline bg-ivory-brand px-3 py-1 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              Reset View
            </button>

            {sceneInteractions.map((item) => {
              const isActive = activeInteractionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleActivateInteraction(item.id)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial border px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand ${
                    isActive
                      ? 'border-gold-brand bg-gold-brand/15 text-navy-brand'
                      : 'border-border-hairline bg-ivory-brand text-navy-brand hover:border-emerald-brand hover:text-emerald-brand'
                  }`}
                >
                  {item.kind === 'sliding-door' ? (
                    <DoorOpen className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
                  )}
                  <span>{item.actionLabel.en}</span>
                </button>
              );
            })}

            <span
              title={uncertaintyTooltip}
              className="hidden rounded-pill bg-sage-brand px-2.5 py-1 text-caption font-medium text-emerald-brand lg:inline-block"
            >
              {isWaitingCorridor
                ? 'Opposite Wall Unmodelled'
                : isLowerCorridor
                  ? 'Interior Rooms Unmodelled'
                  : isPatientWard
                    ? 'Unoccupied View Only · 4th Wall Unmodelled'
                    : 'Visual Proportions (Not CAD)'}
            </span>
          </div>
        </div>

        {/* Concise control hint + reconstruction disclaimer */}
        <p className="border-t border-border-hairline/70 pr-14 pt-2 text-caption text-ink-muted sm:pr-0">
          {navMode === 'first-person' ? (
            <>
              <span className="hidden sm:inline">
                <strong>Controls:</strong> WASD / Arrow keys to walk · Shift for brisk walk · Drag scene or click{' '}
                <em>Lock Mouse</em> to look (Esc releases) · Zone switches transition independently (no unseen connecting doors).
              </span>
              <span className="sm:hidden">
                <strong>Walk Mode:</strong> Hold on-screen arrows to move · Drag view to look · Independent photographed zone (unseen rooms closed).
              </span>
            </>
          ) : (
            <span>
              <strong>Exploration:</strong> Drag to orbit or select <em>First-Person Walk</em> to explore at eye level within verified bounds · Partial photograph-based reconstruction only.
            </span>
          )}
        </p>
      </div>
      )}
    </div>
  );
}
