import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ARCHITECTURAL_EVIDENCE_ZONES } from '@/features/virtual-tour/data/architectural-evidence';
import {
  CINEMATIC_CHAPTERS,
  TOTAL_CINEMATIC_DURATION_SECONDS,
  sampleChapterCameraPose,
  validateAllCinematicPaths,
} from '@/features/virtual-tour/scene/cinematic/camera-paths';
import {
  cinematicReducer,
  createInitialCinematicState,
  getGlobalProgressRatio,
} from '@/features/virtual-tour/scene/cinematic/playback-state';

describe('Master Prompt 3/5 — Cinematic 3D Film Paths & Playback State Machine', () => {
  it('defines 6 evidence-mapped chapters totalling 35-60s with zero unknown zones or ICU leaks', () => {
    expect(CINEMATIC_CHAPTERS).toHaveLength(6);
    expect(TOTAL_CINEMATIC_DURATION_SECONDS).toBeGreaterThanOrEqual(35);
    expect(TOTAL_CINEMATIC_DURATION_SECONDS).toBeLessThanOrEqual(60);

    const validZoneIds = new Set(ARCHITECTURAL_EVIDENCE_ZONES.map((z) => z.id));
    for (const chapter of CINEMATIC_CHAPTERS) {
      expect(validZoneIds.has(chapter.zoneId)).toBe(true);
      expect(chapter.title.en.length).toBeGreaterThan(0);
      expect(chapter.title.te.length).toBeGreaterThan(0);
      expect(chapter.posterImage).toMatch(/^\/images\/architectural-preview\/.+\.webp$/);
    }

    const wardChapter = CINEMATIC_CHAPTERS.find((c) => c.zoneId === 'patient-ward-icu');
    expect(wardChapter?.title.en).toBe('Photographed Patient Ward');
    expect(wardChapter?.title.en.toLowerCase()).not.toContain('icu');
  });

  it('keeps all sampled cinematic camera paths finite and collision-free inside bounds', () => {
    const issues = validateAllCinematicPaths();
    expect(issues).toEqual([]);

    const pos = new THREE.Vector3();
    const tgt = new THREE.Vector3();
    const sample = sampleChapterCameraPose(CINEMATIC_CHAPTERS[2]!, 0.5, pos, tgt);
    expect(Number.isFinite(sample.position.x)).toBe(true);
    expect(Number.isFinite(sample.target.z)).toBe(true);
    expect(sample.fov).toBeGreaterThan(30);
  });

  it('runs deterministic play, pause, resume, replay, tab-visibility, and transition state transitions', () => {
    let state = createInitialCinematicState({ autoplay: false });
    expect(state.status).toBe('idle');
    expect(getGlobalProgressRatio(state)).toBe(0);

    state = cinematicReducer(state, { type: 'START_PLAY' });
    expect(state.status).toBe('playing');

    state = cinematicReducer(state, { type: 'UPDATE_CHAPTER_PROGRESS', elapsedSeconds: 3.5 });
    expect(state.chapterElapsedSeconds).toBe(3.5);

    state = cinematicReducer(state, { type: 'PAUSE' });
    expect(state.status).toBe('paused');
    expect(state.chapterElapsedSeconds).toBe(3.5);

    state = cinematicReducer(state, { type: 'RESUME' });
    expect(state.status).toBe('playing');
    expect(state.chapterElapsedSeconds).toBe(3.5);

    // Tab hidden pauses cleanly with explicit flag
    state = cinematicReducer(state, { type: 'TAB_HIDDEN' });
    expect(state.status).toBe('paused');
    expect(state.pausedByTabVisibility).toBe(true);

    // Cross-zone chapter transition enforces scene isolation handoff via transitionNonce
    state = cinematicReducer(state, {
      type: 'SELECT_CHAPTER',
      chapterId: 'ch3-waiting-corridor',
      autoplay: true,
    });
    expect(state.status).toBe('transitioning');
    expect(state.chapterIndex).toBe(2);

    // Stale nonce ignored
    const staleAttempt = cinematicReducer(state, {
      type: 'TRANSITION_COMPLETE',
      nonce: state.transitionNonce - 1,
    });
    expect(staleAttempt.status).toBe('transitioning');

    // Valid nonce completes transition cleanly
    state = cinematicReducer(state, {
      type: 'TRANSITION_COMPLETE',
      nonce: state.transitionNonce,
    });
    expect(state.status).toBe('playing');

    // Replay resets to Chapter 1 & triggers transition when leaving Waiting Corridor
    state = cinematicReducer(state, { type: 'REPLAY' });
    expect(state.chapterId).toBe('ch1-exterior-establishing');
    expect(state.chapterElapsedSeconds).toBe(0);
    expect(state.status).toBe('transitioning');

    state = cinematicReducer(state, {
      type: 'TRANSITION_COMPLETE',
      nonce: state.transitionNonce,
    });
    expect(state.status).toBe('playing');

    // Completing final chapter settles to completed state
    state = cinematicReducer(state, {
      type: 'SELECT_CHAPTER',
      chapterId: 'ch6-closing-frame',
      autoplay: true,
    });
    state = cinematicReducer(state, {
      type: 'TRANSITION_COMPLETE',
      nonce: state.transitionNonce,
    });
    state = cinematicReducer(state, { type: 'CHAPTER_FINISHED' });
    expect(state.status).toBe('completed');
    expect(getGlobalProgressRatio(state)).toBe(1);

    // Replay from completed state preserves pendingPlayAfterTransition=true
    state = cinematicReducer(state, { type: 'REPLAY' });
    expect(state.status).toBe('transitioning');
    state = cinematicReducer(state, {
      type: 'TRANSITION_COMPLETE',
      nonce: state.transitionNonce,
    });
    expect(state.status).toBe('playing');
  });

  it('keeps static paused chapter progression available when autoplay=false (reduced-motion flow)', () => {
    let state = createInitialCinematicState({ autoplay: false });
    state = cinematicReducer(state, {
      type: 'NEXT_CHAPTER',
      autoplay: false,
    });
    expect(state.chapterId).toBe('ch2-entrance-approach');
    expect(state.status).toBe('transitioning');
    state = cinematicReducer(state, {
      type: 'TRANSITION_COMPLETE',
      nonce: state.transitionNonce,
    });
    expect(state.status).toBe('paused');
  });
});
