'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  CinematicChapterSpec,
  CinematicPlaybackStatus,
} from '../../types';
import { applyCameraPose, sampleChapterCameraPose } from './camera-paths';

export interface CinematicCameraRigProps {
  readonly chapter: CinematicChapterSpec;
  readonly status: CinematicPlaybackStatus;
  readonly chapterElapsedSeconds: number;
  readonly transitionNonce: number;
  readonly prefersReducedMotion: boolean;
  readonly allowMotionUnderReducedPreference: boolean;
  readonly onProgressTick: (elapsedSeconds: number) => void;
  readonly onChapterComplete: () => void;
}

/**
 * Sole active camera controller during Cinematic 3D Film mode.
 * Advances a frame-rate-independent clock inside refs (zero per-frame React state
 * updates), samples smoothstep position/target keyframes, and applies clean
 * rotation matrices without gimbal roll.
 */
export function CinematicCameraRig({
  chapter,
  status,
  chapterElapsedSeconds,
  transitionNonce,
  prefersReducedMotion,
  allowMotionUnderReducedPreference,
  onProgressTick,
  onChapterComplete,
}: CinematicCameraRigProps) {
  const { camera } = useThree();
  const elapsedRef = useRef<number>(chapterElapsedSeconds);
  const lastUiReportRef = useRef<number>(chapterElapsedSeconds);
  const completedEmittedRef = useRef<boolean>(false);
  const posVec = useRef(new THREE.Vector3());
  const tgtVec = useRef(new THREE.Vector3());

  const holdStaticPose = prefersReducedMotion && !allowMotionUnderReducedPreference;

  // Synchronize camera immediately when chapter, reset nonce, or static framing changes
  useEffect(() => {
    elapsedRef.current = chapterElapsedSeconds;
    lastUiReportRef.current = chapterElapsedSeconds;
    completedEmittedRef.current = false;

    const initialRatio = holdStaticPose
      ? 0.45
      : chapter.durationSeconds > 0
        ? Math.max(0, Math.min(1, chapterElapsedSeconds / chapter.durationSeconds))
        : 0;

    const pose = sampleChapterCameraPose(chapter, initialRatio, posVec.current, tgtVec.current);
    applyCameraPose(camera, pose.position, pose.target, pose.fov);
    // Intentionally omit chapterElapsedSeconds to avoid resetting playback every progress tick;
    // synchronization triggers on chapter switch or explicit transitionNonce bump (Replay/Chapter select).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id, transitionNonce, holdStaticPose, camera]);

  useFrame((_, rawDelta) => {
    if (status === 'completed') {
      const endPose = sampleChapterCameraPose(chapter, 1, posVec.current, tgtVec.current);
      applyCameraPose(camera, endPose.position, endPose.target, endPose.fov);
      return;
    }

    if (status !== 'playing') {
      return;
    }

    if (holdStaticPose) {
      const staticPose = sampleChapterCameraPose(chapter, 0.45, posVec.current, tgtVec.current);
      applyCameraPose(camera, staticPose.position, staticPose.target, staticPose.fov);
      return;
    }

    const safeDelta = Math.min(Math.max(rawDelta, 0), 0.25);
    elapsedRef.current = Math.min(
      chapter.durationSeconds,
      elapsedRef.current + safeDelta,
    );

    const progress =
      chapter.durationSeconds > 0
        ? Math.max(0, Math.min(1, elapsedRef.current / chapter.durationSeconds))
        : 1;

    const pose = sampleChapterCameraPose(chapter, progress, posVec.current, tgtVec.current);
    applyCameraPose(camera, pose.position, pose.target, pose.fov);

    if (Math.abs(elapsedRef.current - lastUiReportRef.current) >= 0.12) {
      lastUiReportRef.current = elapsedRef.current;
      onProgressTick(elapsedRef.current);
    }

    if (
      elapsedRef.current >= chapter.durationSeconds &&
      !completedEmittedRef.current
    ) {
      completedEmittedRef.current = true;
      onProgressTick(chapter.durationSeconds);
      onChapterComplete();
    }
  });

  return null;
}
