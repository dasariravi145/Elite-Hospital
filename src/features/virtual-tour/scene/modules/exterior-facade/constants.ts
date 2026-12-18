/**
 * Normalized 3D coordinate system for the front exterior facade of Elite Hospital, Tirupati.
 *
 * Units are normalized proportions derived visually from `Screenshot 2026-12-18 100334.png`,
 * `Screenshot 2026-12-18 100806.png`, and `Screenshot 2026-12-18 100732.png`.
 *
 * UNCERTAINTY DISCLOSURE: Source references are street-level viewer screenshots with
 * perspective foreshortening and no tape-measured CAD dimensions. Coordinates represent
 * faithful visual proportions—not certified architectural survey meters.
 */
export const EXTERIOR_PROPORTIONS = {
  width: 10.0,
  halfWidth: 5.0,
  leftBay: { minX: -5.0, maxX: -2.15, centerX: -3.575, windowWidth: 1.72, windowHeight: 1.48 },
  centerCurvedBay: {
    minX: -2.15,
    maxX: 2.15,
    bulgeDepth: 0.56,
    arcSpan: 4.3,
    windowArcWidth: 3.15,
    windowHeight: 1.48,
  },
  rightBay: { minX: 2.15, maxX: 5.0, centerX: 3.575, windowWidth: 1.72, windowHeight: 1.48 },
  levels: {
    streetY: 0,
    lowerPassageTopY: 1.42,
    porchFloorY: 1.15,
    groundTopY: 3.92,
    signageBottomY: 3.95,
    signageTopY: 5.12,
    mezzanineBottomY: 5.16,
    mezzanineTopY: 6.56,
    upperFloorHeights: [2.28, 2.28, 2.28] as const,
    upperFloorBaseY: [6.62, 8.9, 11.18] as const,
    parapetBottomY: 13.46,
    parapetTopY: 14.08,
  },
  dimensionalUncertaintyNote:
    'Normalized visual proportions estimated from portrait/landscape reference screenshots; exact physical dimensions and building depth remain unverified.',
} as const;

export const EXTERIOR_CAMERA_LIMITS = {
  minAzimuthAngle: -0.36,
  maxAzimuthAngle: 0.36,
  minPolarAngle: 0.88,
  maxPolarAngle: 1.62,
  minDistance: 5.5,
  maxDistance: 25,
} as const;
