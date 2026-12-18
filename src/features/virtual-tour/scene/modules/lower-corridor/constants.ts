/**
 * Normalized visual proportions for the lower-level 24/7 corridor and concrete
 * staircase reconstructed from `Screenshot 2026-12-18 100412.png`.
 *
 * UNCERTAINTY DISCLOSURE: Source evidence is a single square-ish smartphone
 * photograph with foreshortening and no tape-measured architectural survey.
 * Opposite unseen interiors behind counter windows (Pharmacy, Lab, Dialysis,
 * ICU) and the deep rear end of the passage are UNKNOWN and strictly omitted.
 */
export const LOWER_CORRIDOR_PROPORTIONS = {
  corridorLeftX: -1.35,
  corridorRightX: 1.45,
  corridorWidth: 2.8,
  corridorStartZ: 5.0,
  corridorEndZ: -5.4,
  signPlaneZ: 1.95,
  ceilingHeight: 2.48,
  rightTileHeight: 1.35,
  rightHandrailY: 0.86,
  stairMinX: -2.35,
  stairMaxX: -1.4,
  dimensionalUncertaintyNote:
    'Normalized visual proportions from 100412.png only; unseen rooms behind counter windows (Pharmacy, Lab, Dialysis, ICU) and the deep rear corridor end remain unmodelled.',
} as const;

/**
 * Tightly clamped camera bounds focused on the photographed threshold,
 * left concrete staircase, overhead 24/7 signboard, and lower passage without
 * entering opaque windows or unseen rear/side spaces.
 */
export const LOWER_CORRIDOR_CAMERA_LIMITS = {
  minAzimuthAngle: -0.26,
  maxAzimuthAngle: 0.28,
  minPolarAngle: 1.15,
  maxPolarAngle: 1.62,
  minDistance: 2.8,
  maxDistance: 8.8,
} as const;
