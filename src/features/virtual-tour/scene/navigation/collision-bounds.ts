import { DEFAULT_FIRST_PERSON_CONFIG } from '../../config/tour-config';
import type {
  ArchitecturalZoneId,
  AxisAlignedBox2D,
  FirstPersonZoneBounds,
} from '../../types';
import { LOWER_CORRIDOR_PROPORTIONS } from '../modules/lower-corridor/constants';
import { PATIENT_WARD_PROPORTIONS } from '../modules/patient-ward/constants';
import { WAITING_CORRIDOR_PROPORTIONS } from '../modules/waiting-corridor/constants';

/**
 * Geometry-derived walkable envelopes, AABB obstacles, and clamped look angles
 * for each independently reconstructed Elite Hospital scene.
 *
 * Unknown boundaries (opposite waiting-corridor wall, unmodelled patient-ward
 * fourth wall, behind-window lower passage rooms, and side/rear building
 * elevations) are strictly fenced outside walkable and visual bounds.
 */
export const ZONE_FIRST_PERSON_BOUNDS: Record<ArchitecturalZoneId, FirstPersonZoneBounds> = {
  'front-exterior-facade': {
    startPosition: [0, DEFAULT_FIRST_PERSON_CONFIG.eyeHeight, 10.4],
    startYaw: 0,
    startPitch: 0.22,
    walkBounds: {
      minX: -5.2,
      maxX: 5.2,
      minZ: 2.35,
      maxZ: 11.4,
      eyeY: DEFAULT_FIRST_PERSON_CONFIG.eyeHeight,
    },
    lookBounds: {
      minYaw: -0.95,
      maxYaw: 0.95,
      minPitch: -0.3,
      maxPitch: 0.62,
    },
    obstacles: [],
  },
  'main-signage-and-awning': {
    startPosition: [0.15, DEFAULT_FIRST_PERSON_CONFIG.eyeHeight, 7.2],
    startYaw: 0,
    startPitch: 0.24,
    walkBounds: {
      minX: -5.2,
      maxX: 5.2,
      minZ: 2.35,
      maxZ: 11.4,
      eyeY: DEFAULT_FIRST_PERSON_CONFIG.eyeHeight,
    },
    lookBounds: {
      minYaw: -0.95,
      maxYaw: 0.95,
      minPitch: -0.3,
      maxPitch: 0.62,
    },
    obstacles: [],
  },
  'entrance-steps-and-porch': {
    startPosition: [-1.2, DEFAULT_FIRST_PERSON_CONFIG.eyeHeight, 4.9],
    startYaw: -0.1,
    startPitch: 0.08,
    walkBounds: {
      minX: -5.2,
      maxX: 5.2,
      minZ: 2.35,
      maxZ: 11.4,
      eyeY: DEFAULT_FIRST_PERSON_CONFIG.eyeHeight,
    },
    lookBounds: {
      minYaw: -0.95,
      maxYaw: 0.95,
      minPitch: -0.3,
      maxPitch: 0.62,
    },
    obstacles: [],
  },
  'lower-level-passage': {
    startPosition: [-0.04, 1.56, 4.65],
    startYaw: 0,
    startPitch: 0.04,
    walkBounds: {
      minX: LOWER_CORRIDOR_PROPORTIONS.corridorLeftX + 0.28, // -1.07
      maxX: LOWER_CORRIDOR_PROPORTIONS.corridorRightX - 0.28, // 1.17
      minZ: -3.2,
      maxZ: 4.75,
      eyeY: 1.56,
    },
    lookBounds: {
      minYaw: -0.78,
      maxYaw: 0.78,
      minPitch: -0.34,
      maxPitch: 0.56,
    },
    obstacles: [
      {
        label: 'Left burgundy patient stretcher trolley',
        minX: -1.35,
        maxX: -0.58,
        minZ: 0.16,
        maxZ: 1.68,
      },
      {
        label: 'Right cobalt-blue patient transfer trolley',
        minX: 0.66,
        maxX: 1.45,
        minZ: 0.44,
        maxZ: 1.24,
      },
    ],
  },
  'waiting-corridor': {
    startPosition: [0.82, 1.56, 4.15],
    startYaw: 0.24,
    startPitch: -0.02,
    walkBounds: {
      minX: WAITING_CORRIDOR_PROPORTIONS.partitionX + 0.34, // -1.31
      maxX: 1.38,
      minZ: -4.25,
      maxZ: 4.7,
      eyeY: 1.56,
    },
    lookBounds: {
      // Yaw > 0 faces -X (photographed left partition); yaw < 0 capped to avoid unmodelled opposite wall
      minYaw: -0.32,
      maxYaw: 1.12,
      minPitch: -0.34,
      maxPitch: 0.48,
    },
    obstacles: [
      {
        label: '3-seater silver/chrome hospital waiting bench',
        minX: -1.65,
        maxX: -1.0,
        minZ: -0.8,
        maxZ: 1.0,
      },
      {
        label: 'Foreground small dark desk edge',
        minX: -1.65,
        maxX: -0.82,
        minZ: 4.12,
        maxZ: 4.78,
      },
      {
        label: 'Far end Lord Venkateswara altar cabinet',
        minX: -0.25,
        maxX: 0.92,
        minZ: -5.6,
        maxZ: -5.1,
      },
    ],
  },
  'patient-ward-icu': {
    startPosition: [-0.08, 1.58, 4.1],
    startYaw: 0.06,
    startPitch: -0.05,
    walkBounds: {
      minX: PATIENT_WARD_PROPORTIONS.wardLeftX + 1.85, // -0.80
      maxX: PATIENT_WARD_PROPORTIONS.wardRightX - 1.85, // 0.80
      minZ: -2.8,
      maxZ: 4.5,
      eyeY: 1.58,
    },
    lookBounds: {
      // Prevents turning around 180 deg toward the unmodelled camera-side 4th wall
      minYaw: -0.68,
      maxYaw: 0.9,
      minPitch: -0.35,
      maxPitch: 0.42,
    },
    obstacles: [
      {
        label: 'Right foreground Bed R1 (elevated backrest)',
        minX: 0.5,
        maxX: 2.65,
        minZ: 1.78,
        maxZ: 2.78,
      },
      {
        label: 'Bedside overbed table',
        minX: 0.08,
        maxX: 0.82,
        minZ: 2.22,
        maxZ: 2.7,
      },
      {
        label: 'Right middle Bed R2',
        minX: 0.5,
        maxX: 2.65,
        minZ: -0.45,
        maxZ: 0.55,
      },
      {
        label: 'Right rear Bed R3',
        minX: 0.5,
        maxX: 2.65,
        minZ: -2.45,
        maxZ: -1.45,
      },
      {
        label: 'Left foreground Bed L1',
        minX: -2.65,
        maxX: -0.58,
        minZ: 1.55,
        maxZ: 2.55,
      },
      {
        label: 'Left rear Bed L2',
        minX: -2.65,
        maxX: -0.58,
        minZ: -0.95,
        maxZ: 0.05,
      },
      {
        label: 'Rear wooden nursing desk',
        minX: -1.35,
        maxX: 0.55,
        minZ: -4.6,
        maxZ: -3.25,
      },
    ],
  },
};

export function clampLookAngles(
  yaw: number,
  pitch: number,
  lookBounds: FirstPersonZoneBounds['lookBounds'],
): { yaw: number; pitch: number } {
  return {
    yaw: Math.max(lookBounds.minYaw, Math.min(lookBounds.maxYaw, yaw)),
    pitch: Math.max(lookBounds.minPitch, Math.min(lookBounds.maxPitch, pitch)),
  };
}

function isInsideInflatedBox(
  x: number,
  z: number,
  box: AxisAlignedBox2D,
  radius: number,
): boolean {
  return (
    x > box.minX - radius &&
    x < box.maxX + radius &&
    z > box.minZ - radius &&
    z < box.maxZ + radius
  );
}

/**
 * Resolves planar first-person movement against the active zone's walkable perimeter
 * and AABB obstacles using independent X/Z sliding checks so visitors glide along
 * furniture edges without penetrating geometry or escaping reconstructed bounds.
 */
export function resolveFirstPersonMovement({
  currentX,
  currentZ,
  deltaX,
  deltaZ,
  bounds,
  radius = 0.2,
}: {
  readonly currentX: number;
  readonly currentZ: number;
  readonly deltaX: number;
  readonly deltaZ: number;
  readonly bounds: FirstPersonZoneBounds;
  readonly radius?: number;
}): { x: number; z: number } {
  const { walkBounds, obstacles } = bounds;

  // Attempt X translation first, sliding cleanly along Z-aligned obstacles
  let nextX = Math.max(
    walkBounds.minX,
    Math.min(walkBounds.maxX, currentX + deltaX),
  );
  for (const box of obstacles) {
    if (isInsideInflatedBox(nextX, currentZ, box, radius)) {
      nextX = currentX;
      break;
    }
  }

  // Attempt Z translation next, sliding cleanly along X-aligned obstacles
  let nextZ = Math.max(
    walkBounds.minZ,
    Math.min(walkBounds.maxZ, currentZ + deltaZ),
  );
  for (const box of obstacles) {
    if (isInsideInflatedBox(nextX, nextZ, box, radius)) {
      nextZ = currentZ;
      break;
    }
  }

  return {
    x: Math.max(walkBounds.minX, Math.min(walkBounds.maxX, nextX)),
    z: Math.max(walkBounds.minZ, Math.min(walkBounds.maxZ, nextZ)),
  };
}
