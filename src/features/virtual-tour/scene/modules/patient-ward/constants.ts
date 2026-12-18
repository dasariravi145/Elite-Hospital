/**
 * Normalized visual proportions for the unoccupied multi-bed Patient Ward / ICU
 * reconstructed strictly from `Screenshot 2026-12-18 100506.png`.
 *
 * PRIVACY & UNCERTAINTY DISCLOSURE: The original screenshot depicts identifiable
 * patients, an attendant, and hospital staff. Every person, personal belonging,
 * and readable patient record is strictly omitted from 3D reconstruction.
 * The unseen camera-side fourth wall, doorway behind the camera, rooms behind
 * the rear wooden door, and exact room dimensions are UNKNOWN and unmodelled.
 */
export const PATIENT_WARD_PROPORTIONS = {
  wardLeftX: -2.65,
  wardRightX: 2.65,
  wardWidth: 5.3,
  wardFrontZ: 5.8,
  wardBackZ: -4.6,
  ceilingHeight: 3.05,
  bedCount: 5,
  dimensionalUncertaintyNote:
    'Normalized visual proportions from 100506.png (unoccupied empty ward only); camera-side wall, rear rooms, exact dimensions, and any patient/staff presence remain unmodelled.',
} as const;

/**
 * Tightly clamped interior orbit bounds centered within the photographed bay
 * so the camera cannot swing behind the unknown camera-side wall or clip outside
 * left/right ward boundaries.
 */
export const PATIENT_WARD_CAMERA_LIMITS = {
  minAzimuthAngle: -0.2,
  maxAzimuthAngle: 0.44,
  minPolarAngle: 1.22,
  maxPolarAngle: 1.56,
  minDistance: 3.2,
  maxDistance: 5.85,
} as const;
