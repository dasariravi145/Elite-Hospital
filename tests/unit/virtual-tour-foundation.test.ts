import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARCHITECTURAL_EVIDENCE_ZONES,
  UNKNOWN_ARCHITECTURAL_AREAS,
} from '@/features/virtual-tour/data/architectural-evidence';
import { ORIGINAL_REFERENCE_MANIFEST } from '@/features/virtual-tour/data/reference-manifest';
import {
  VIRTUAL_TOUR_CONFIG,
  VIRTUAL_TOUR_SCENE_MODULES,
} from '@/features/virtual-tour/config/tour-config';
import {
  EXTERIOR_CAMERA_LIMITS,
  EXTERIOR_PROPORTIONS,
} from '@/features/virtual-tour/scene/modules/exterior-facade/constants';
import {
  WAITING_CORRIDOR_CAMERA_LIMITS,
  WAITING_CORRIDOR_PROPORTIONS,
} from '@/features/virtual-tour/scene/modules/waiting-corridor/constants';
import {
  LOWER_CORRIDOR_CAMERA_LIMITS,
  LOWER_CORRIDOR_PROPORTIONS,
} from '@/features/virtual-tour/scene/modules/lower-corridor/constants';
import {
  PATIENT_WARD_CAMERA_LIMITS,
  PATIENT_WARD_PROPORTIONS,
} from '@/features/virtual-tour/scene/modules/patient-ward/constants';
import {
  NON_INTERACTIVE_SAFEGUARDS,
  SIGNAGE_REFERENCED_SERVICE_LABELS,
  VERIFIED_SCENE_INTERACTIONS,
  getInteractionsForModule,
} from '@/features/virtual-tour/data/interactions';
import {
  ZONE_FIRST_PERSON_BOUNDS,
  clampLookAngles,
  resolveFirstPersonMovement,
} from '@/features/virtual-tour/scene/navigation/collision-bounds';

describe('Prompt 3/12 — Isolated 3D Virtual Tour Foundation', () => {
  it('documents all 7 original reference PNG files with verified dimensions and privacy metadata', () => {
    expect(ORIGINAL_REFERENCE_MANIFEST).toHaveLength(7);

    const filenames = new Set(
      ORIGINAL_REFERENCE_MANIFEST.map((item) => item.originalFilename),
    );
    expect(filenames.size).toBe(7);

    for (const item of ORIGINAL_REFERENCE_MANIFEST) {
      expect(item.format).toBe('png');
      expect(item.dimensions.width).toBeGreaterThan(0);
      expect(item.dimensions.height).toBeGreaterThan(0);
      expect(item.explicitRestrictions.length).toBeGreaterThan(0);
    }
  });

  it('maps every architectural evidence zone to valid original references and keeps unknown areas unmodelled', () => {
    const refIds = new Set(ORIGINAL_REFERENCE_MANIFEST.map((r) => r.id));
    const moduleKeys = new Set(VIRTUAL_TOUR_SCENE_MODULES.map((m) => m.key));

    expect(ARCHITECTURAL_EVIDENCE_ZONES).toHaveLength(6);
    for (const zone of ARCHITECTURAL_EVIDENCE_ZONES) {
      expect(moduleKeys.has(zone.sceneModuleKey)).toBe(true);
      expect(zone.sourceReferenceIds.length).toBeGreaterThan(0);
      for (const refId of zone.sourceReferenceIds) {
        expect(refIds.has(refId)).toBe(true);
      }
    }

    expect(UNKNOWN_ARCHITECTURAL_AREAS.length).toBeGreaterThanOrEqual(8);
    for (const unknownArea of UNKNOWN_ARCHITECTURAL_AREAS) {
      expect(unknownArea.mustNotModel).toBe(true);
    }
  });

  it('enforces CSP-safe config without WASM/Blob workers and keeps ordinary public routes free of Three.js imports', () => {
    expect(VIRTUAL_TOUR_CONFIG.useWasmDecoders).toBe(false);
    expect(VIRTUAL_TOUR_CONFIG.useBlobWorkers).toBe(false);
    expect(VIRTUAL_TOUR_CONFIG.allowExternalAssetUrls).toBe(false);

    const ordinaryFiles = [
      'src/app/layout.tsx',
      'src/app/(public)/layout.tsx',
      'src/app/(public)/page.tsx',
      'src/components/layout/public-header.tsx',
      'src/components/layout/public-footer.tsx',
    ];

    for (const relPath of ordinaryFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
      expect(content).not.toContain('three');
      expect(content).not.toContain('@react-three');
      expect(content).not.toContain('virtual-tour');
    }
  });

  it('constrains exterior front reconstruction proportions and camera limits against unverified sides or rear views', () => {
    expect(EXTERIOR_PROPORTIONS.levels.upperFloorBaseY).toHaveLength(3);
    expect(EXTERIOR_PROPORTIONS.centerCurvedBay.bulgeDepth).toBeGreaterThan(0);
    expect(EXTERIOR_PROPORTIONS.dimensionalUncertaintyNote.toLowerCase()).toContain(
      'unverified',
    );
    expect(EXTERIOR_CAMERA_LIMITS.minAzimuthAngle).toBeGreaterThan(-Math.PI / 4);
    expect(EXTERIOR_CAMERA_LIMITS.maxAzimuthAngle).toBeLessThan(Math.PI / 4);

    const exteriorModule = VIRTUAL_TOUR_SCENE_MODULES.find(
      (m) => m.key === 'exterior-facade',
    );
    expect(exteriorModule?.status).toBe('reconstructed_exterior');

    const corridorModule = VIRTUAL_TOUR_SCENE_MODULES.find(
      (m) => m.key === 'waiting-corridor',
    );
    expect(corridorModule?.status).toBe('reconstructed_interior');
    expect(WAITING_CORRIDOR_PROPORTIONS.dimensionalUncertaintyNote.toLowerCase()).toContain(
      'opposite wall',
    );
    expect(WAITING_CORRIDOR_CAMERA_LIMITS.maxDistance).toBeLessThan(12);

    const lowerPassageModule = VIRTUAL_TOUR_SCENE_MODULES.find(
      (m) => m.key === 'lower-passage',
    );
    expect(lowerPassageModule?.status).toBe('reconstructed_interior');
    expect(LOWER_CORRIDOR_PROPORTIONS.dimensionalUncertaintyNote.toLowerCase()).toContain(
      'unseen rooms',
    );
    expect(LOWER_CORRIDOR_CAMERA_LIMITS.maxDistance).toBeLessThan(12);

    const wardModule = VIRTUAL_TOUR_SCENE_MODULES.find(
      (m) => m.key === 'patient-ward',
    );
    expect(wardModule?.status).toBe('reconstructed_interior');
    expect(PATIENT_WARD_PROPORTIONS.bedCount).toBe(5);
    expect(PATIENT_WARD_PROPORTIONS.dimensionalUncertaintyNote.toLowerCase()).toContain(
      'camera-side wall',
    );
    expect(PATIENT_WARD_CAMERA_LIMITS.maxDistance).toBeLessThan(12);
  });

  it('enforces first-person collision boundaries and look clamps across all verified zones without exposing unmodelled spaces', () => {
    for (const zone of ARCHITECTURAL_EVIDENCE_ZONES) {
      const bounds = ZONE_FIRST_PERSON_BOUNDS[zone.id];
      expect(bounds).toBeDefined();
      expect(bounds.walkBounds.eyeY).toBeGreaterThanOrEqual(1.5);
      expect(bounds.walkBounds.eyeY).toBeLessThanOrEqual(1.75);
      // Initial pose must fall inside walkable bounds
      expect(bounds.startPosition[0]).toBeGreaterThanOrEqual(bounds.walkBounds.minX);
      expect(bounds.startPosition[0]).toBeLessThanOrEqual(bounds.walkBounds.maxX);
      expect(bounds.startPosition[2]).toBeGreaterThanOrEqual(bounds.walkBounds.minZ);
      expect(bounds.startPosition[2]).toBeLessThanOrEqual(bounds.walkBounds.maxZ);
    }

    // 1. Exterior stays on sidewalk strictly outside entrance steps (minZ = 2.35)
    const extBounds = ZONE_FIRST_PERSON_BOUNDS['front-exterior-facade'];
    const extBlocked = resolveFirstPersonMovement({
      currentX: 0,
      currentZ: 2.5,
      deltaX: 0,
      deltaZ: -3.0,
      bounds: extBounds,
    });
    expect(extBlocked.z).toBe(extBounds.walkBounds.minZ);

    // 2. Waiting corridor blocks penetrating waiting bench & hides opposite wall
    const waitBounds = ZONE_FIRST_PERSON_BOUNDS['waiting-corridor'];
    const benchBlocked = resolveFirstPersonMovement({
      currentX: -0.6,
      currentZ: 0.1,
      deltaX: -1.0,
      deltaZ: 0,
      bounds: waitBounds,
      radius: 0.2,
    });
    expect(benchBlocked.x).toBe(-0.6);
    const waitLook = clampLookAngles(-2.0, 0, waitBounds.lookBounds);
    expect(waitLook.yaw).toBe(waitBounds.lookBounds.minYaw);

    // 3. Lower passage slides down central aisle and stops outside parked trolleys
    const lowerBounds = ZONE_FIRST_PERSON_BOUNDS['lower-level-passage'];
    const aisleWalk = resolveFirstPersonMovement({
      currentX: 0,
      currentZ: 2.0,
      deltaX: 0,
      deltaZ: -1.2,
      bounds: lowerBounds,
    });
    expect(aisleWalk.z).toBeCloseTo(0.8, 3);
    const trolleyBlocked = resolveFirstPersonMovement({
      currentX: -0.2,
      currentZ: 0.9,
      deltaX: -0.8,
      deltaZ: 0,
      bounds: lowerBounds,
      radius: 0.2,
    });
    expect(trolleyBlocked.x).toBe(-0.2);

    // 4. Patient ward blocks beds/nursing desk & prevents turning toward missing 4th wall
    const wardBounds = ZONE_FIRST_PERSON_BOUNDS['patient-ward-icu'];
    const bedBlocked = resolveFirstPersonMovement({
      currentX: 0.2,
      currentZ: 0.05,
      deltaX: 0.9,
      deltaZ: 0,
      bounds: wardBounds,
      radius: 0.2,
    });
    expect(bedBlocked.x).toBe(0.2);
    const wardLook = clampLookAngles(3.0, 0, wardBounds.lookBounds);
    expect(wardLook.yaw).toBe(wardBounds.lookBounds.maxYaw);
  });

  it('restricts physical door animation strictly to the waiting sliding partition and keeps unphotographed interiors sealed', () => {
    const slidingInteractions = VERIFIED_SCENE_INTERACTIONS.filter(
      (item) => item.kind === 'sliding-door',
    );
    expect(slidingInteractions).toHaveLength(1);
    expect(slidingInteractions[0]?.id).toBe('waiting-sliding-door');
    expect(slidingInteractions[0]?.sourceFilename).toBe('Screenshot 2026-12-18 100152.png');

    // Exterior & Lower corridor must have informational-only signage/door disclosures (zero room openings)
    for (const modKey of ['exterior-facade', 'entrance-porch', 'lower-passage'] as const) {
      const items = getInteractionsForModule(modKey);
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.kind).toBe('info-only');
      }
    }

    // Patient ward exposes zero interactive doors or exits and uses non-ICU public wording
    expect(getInteractionsForModule('patient-ward')).toHaveLength(0);
    const wardZone = ARCHITECTURAL_EVIDENCE_ZONES.find((z) => z.id === 'patient-ward-icu');
    expect(wardZone?.title.en).toBe('Photographed Patient Ward');
    expect(wardZone?.title.en.toLowerCase()).not.toContain('icu');

    // Explicitly documents non-interactive counter windows, ward rear doors, and partial reception assessment
    const safeguardIds = new Set(NON_INTERACTIVE_SAFEGUARDS.map((s) => s.id));
    expect(safeguardIds.has('lower-counter-windows')).toBe(true);
    expect(safeguardIds.has('patient-ward-rear-doors')).toBe(true);
    expect(safeguardIds.has('reception-glimpse-assessment')).toBe(true);
    expect(SIGNAGE_REFERENCED_SERVICE_LABELS.length).toBeGreaterThanOrEqual(5);
  });
});
