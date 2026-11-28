/**
 * Restrained motion configuration for Elite Signature Care.
 * Only opacity and gentle transform curves are used; continuous floating,
 * bouncing buttons, parallax, and animated statistic counters are prohibited.
 */
export const ELITE_EASE = [0.22, 1, 0.36, 1] as const;

export const MOTION_DURATIONS = {
  instant: 0,
  fast: 0.16,
  base: 0.28,
  editorial: 0.42,
} as const;

export function getMotionDuration(
  prefersReducedMotion: boolean,
  duration: keyof typeof MOTION_DURATIONS = 'editorial',
): number {
  return prefersReducedMotion ? 0 : MOTION_DURATIONS[duration];
}

export const SECTION_ENTRANCE_TRANSITION = {
  duration: MOTION_DURATIONS.editorial,
  ease: ELITE_EASE,
} as const;

export const IMAGE_REVEAL_TRANSITION = {
  duration: MOTION_DURATIONS.base,
  ease: ELITE_EASE,
} as const;

export const INTERACTIVE_TRANSITION = {
  duration: MOTION_DURATIONS.fast,
  ease: ELITE_EASE,
} as const;
