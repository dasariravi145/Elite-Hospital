/**
 * Normalized visual proportions for the photographed waiting & consultation
 * corridor in `Screenshot 2026-12-18 100152.png`.
 *
 * UNCERTAINTY DISCLOSURE: Exact corridor width, overall length, opposite (right-hand)
 * wall, rooms behind the partition, and full ceiling layout are UNKNOWN and
 * strictly omitted from 3D geometry.
 */
export const WAITING_CORRIDOR_PROPORTIONS = {
  partitionX: -1.65,
  visibleFloorMinX: -1.65,
  visibleFloorMaxX: 2.35,
  corridorStartZ: 5.5,
  corridorEndZ: -5.6,
  ceilingHeight: 3.05,
  waistRailY: 1.05,
  transomBottomY: 2.52,
  benchCenterZ: 0.1,
  dimensionalUncertaintyNote:
    'Covers only the photographed waiting corridor view (100152.png); opposite wall, exact width/length, and unseen rooms are intentionally excluded.',
} as const;

/**
 * Tightly clamped interior orbit bounds keeping the camera oriented along the
 * photographed partition wall and end mural without exposing unseen boundaries.
 */
export const WAITING_CORRIDOR_CAMERA_LIMITS = {
  minAzimuthAngle: -0.22,
  maxAzimuthAngle: 0.45,
  minPolarAngle: 1.18,
  maxPolarAngle: 1.58,
  minDistance: 2.8,
  maxDistance: 8.6,
} as const;
