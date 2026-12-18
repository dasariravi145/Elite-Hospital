'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { LOWER_CORRIDOR_PROPORTIONS } from './constants';
import { createLowerCorridorTextures } from './procedural-textures';

/**
 * Builds the sloped concrete left staircase stringer/parapet wall profile
 * visible along the left edge of `Screenshot 2026-12-18 100412.png`.
 */
function createStairStringerGeometry(): THREE.BufferGeometry {
  // Local (u, v) maps via rotationY(+PI/2) -> (z = 4.9 - u, y = v, x = d)
  const s = new THREE.Shape();
  s.moveTo(0.0, 1.32);
  s.lineTo(3.05, 2.52);
  s.lineTo(4.0, 2.52);
  s.lineTo(4.0, 3.38);
  s.lineTo(3.05, 3.38);
  s.lineTo(0.0, 1.88);
  s.closePath();

  const geom = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: false,
  });
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the continuous stainless-steel staircase handrail following the slope
 * from foreground-left up to the flat top landing.
 */
function createStairHandrailGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.24, 4.78),
    new THREE.Vector3(0, 2.95, 3.45),
    new THREE.Vector3(0, 3.74, 1.98),
    new THREE.Vector3(0, 3.74, 1.15),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.024, 10, false);
}

/**
 * Builds the continuous stainless-steel grab rail along the beige-tiled right wall,
 * including the short sloped threshold apron lead-in at the foreground.
 */
function createRightWallHandrailGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.98, 4.75),
    new THREE.Vector3(0, 0.86, 3.55),
    new THREE.Vector3(0, 0.86, 0.2),
    new THREE.Vector3(0, 0.86, -4.1),
  ]);
  return new THREE.TubeGeometry(curve, 28, 0.022, 10, false);
}

/**
 * Reconstructs the photographed lower-level corridor, concrete left staircase,
 * stainless rails, overhead "24/7 SERVICE" fascia, terracotta floor, beige tiled
 * right wall with two sliding counter windows, fire extinguisher, and two empty
 * parked trolleys observed in `Screenshot 2026-12-18 100412.png`.
 */
export interface LowerCorridorSceneProps {
  readonly isSignageHighlighted?: boolean;
  readonly onSelectSignage?: () => void;
  readonly onHoverSignage?: (hovered: boolean) => void;
}

export function LowerCorridorScene({
  isSignageHighlighted = false,
  onSelectSignage,
  onHoverSignage,
}: LowerCorridorSceneProps = {}) {
  const textures = useMemo(() => createLowerCorridorTextures(), []);

  const geometries = useMemo(() => {
    return {
      stairStringer: createStairStringerGeometry(),
      stairHandrail: createStairHandrailGeometry(),
      rightWallHandrail: createRightWallHandrailGeometry(),
    };
  }, []);

  const materials = useMemo(() => {
    const terracottaFloor = new THREE.MeshStandardMaterial({
      map: textures.terracottaFloorMap,
      roughnessMap: textures.terracottaFloorRoughness,
      roughness: 0.52,
      metalness: 0.04,
      envMapIntensity: 0.72,
    });

    const rampFloor = new THREE.MeshStandardMaterial({
      map: textures.foregroundRampMap,
      roughness: 0.68,
      metalness: 0.02,
    });

    const beigeTiles = new THREE.MeshStandardMaterial({
      map: textures.beigeWallTileMap,
      roughness: 0.36,
      metalness: 0.05,
      envMapIntensity: 0.85,
    });

    const paleBlueBand = new THREE.MeshStandardMaterial({
      color: '#A9C7D8',
      roughness: 0.72,
      metalness: 0.02,
    });

    const plasterWall = new THREE.MeshStandardMaterial({
      color: '#E6E3DD',
      roughness: 0.82,
      metalness: 0.02,
    });

    const stairConcrete = new THREE.MeshStandardMaterial({
      color: '#C9BFB2',
      roughness: 0.86,
      metalness: 0.02,
    });

    const overheadSign = new THREE.MeshStandardMaterial({
      map: textures.overheadSignMap,
      roughness: 0.38,
      metalness: 0.04,
      emissive: '#FFFFFF',
      emissiveMap: textures.overheadSignMap,
      emissiveIntensity: 0.14,
    });

    const brushedSteel = new THREE.MeshStandardMaterial({
      color: '#D5DCE2',
      roughness: 0.18,
      metalness: 0.88,
      envMapIntensity: 1.32,
    });

    const darkMetal = new THREE.MeshStandardMaterial({
      color: '#2B3137',
      roughness: 0.46,
      metalness: 0.55,
    });

    const counterWindow = new THREE.MeshStandardMaterial({
      map: textures.counterWindowMap,
      roughness: 0.12,
      metalness: 0.24,
      envMapIntensity: 1.35,
    });

    const aluminumFrame = new THREE.MeshStandardMaterial({
      color: '#7E8790',
      roughness: 0.35,
      metalness: 0.65,
    });

    const whiteSpandrel = new THREE.MeshStandardMaterial({
      map: textures.whiteSpandrelMap,
      roughness: 0.48,
      metalness: 0.08,
    });

    const frostedUpperGlass = new THREE.MeshStandardMaterial({
      color: '#C4D2DA',
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.68,
    });

    const burgundyCushion = new THREE.MeshStandardMaterial({
      color: '#6E3548',
      roughness: 0.58,
      metalness: 0.04,
    });

    const blueCushion = new THREE.MeshStandardMaterial({
      color: '#31497E',
      roughness: 0.56,
      metalness: 0.04,
    });

    const extinguisherRed = new THREE.MeshStandardMaterial({
      color: '#C42024',
      roughness: 0.32,
      metalness: 0.24,
    });

    const neutralBack = new THREE.MeshStandardMaterial({
      color: '#CBC6BD',
      roughness: 0.92,
      metalness: 0.0,
    });

    const tubeGlow = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#F2F8FF',
      emissiveIntensity: 1.05,
      roughness: 0.22,
    });

    const placard = new THREE.MeshStandardMaterial({
      map: textures.wallPlacardMap,
      roughness: 0.6,
    });

    const contactShadow = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });

    return {
      terracottaFloor,
      rampFloor,
      beigeTiles,
      paleBlueBand,
      plasterWall,
      stairConcrete,
      overheadSign,
      brushedSteel,
      darkMetal,
      counterWindow,
      aluminumFrame,
      whiteSpandrel,
      frostedUpperGlass,
      burgundyCushion,
      blueCushion,
      extinguisherRed,
      neutralBack,
      tubeGlow,
      placard,
      contactShadow,
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      textures.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [textures, geometries, materials]);

  const {
    corridorLeftX,
    corridorRightX,
    corridorWidth,
    corridorEndZ,
    signPlaneZ,
    ceilingHeight,
    rightTileHeight,
  } = LOWER_CORRIDOR_PROPORTIONS;

  const centerX = (corridorLeftX + corridorRightX) / 2; // 0.05
  const flatLength = 3.8 - corridorEndZ; // 9.2
  const flatCenterZ = (3.8 + corridorEndZ) / 2; // -0.8

  // 9 concrete stair steps rising from (z=4.75, y=1.42) up to (z=2.05, y=2.95)
  const stairSteps = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const z = 4.65 - t * 2.55;
    const y = 1.48 + t * 1.45;
    return { key: i, z, y };
  });

  // Left stair handrail vertical stanchions resting along sloped concrete top
  const stairPosts: ReadonlyArray<[number, number]> = [
    [4.65, 1.98],
    [3.35, 2.68],
    [2.1, 3.38],
  ];

  // Right wall grab rail mounting brackets
  const rightRailMountsZ = [3.4, 2.1, 0.7, -0.8, -2.3, -3.8];

  return (
    <group name="lower-corridor-root">
      {/* ================================================================
          TERRACOTTA CORRIDOR FLOOR & FOREGROUND ANTI-SKID THRESHOLD RAMP
         ================================================================ */}
      <mesh
        position={[centerX, 0, flatCenterZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.terracottaFloor}
        receiveShadow
      >
        <planeGeometry args={[corridorWidth, flatLength]} />
      </mesh>

      {/* Gently sloped foreground threshold ramp matching bottom of 100412.png */}
      <mesh
        position={[centerX, 0.065, 4.4]}
        rotation={[-Math.PI / 2 + 0.11, 0, 0]}
        material={materials.rampFloor}
        receiveShadow
      >
        <planeGeometry args={[corridorWidth + 0.25, 1.25]} />
      </mesh>

      {/* Neutral lower threshold curb block */}
      <mesh
        position={[centerX, -0.08, 4.5]}
        material={materials.stairConcrete}
        receiveShadow
      >
        <boxGeometry args={[corridorWidth + 1.8, 0.16, 1.4]} />
      </mesh>

      {/* ================================================================
          CORRIDOR CEILING & OVERHEAD FLUORESCENT LIGHTING (UNDER FASCIA)
         ================================================================ */}
      <mesh
        position={[centerX, ceilingHeight + 0.04, (signPlaneZ + corridorEndZ) / 2]}
        material={materials.plasterWall}
        receiveShadow
      >
        <boxGeometry args={[corridorWidth + 0.2, 0.08, signPlaneZ - corridorEndZ]} />
      </mesh>

      {[0.65, -2.1].map((lz) => (
        <group key={lz} position={[centerX - 0.1, ceilingHeight - 0.015, lz]}>
          <mesh material={materials.aluminumFrame}>
            <boxGeometry args={[0.16, 0.03, 1.18]} />
          </mesh>
          <mesh position={[0, -0.016, 0]} material={materials.tubeGlow}>
            <boxGeometry args={[0.09, 0.012, 1.12]} />
          </mesh>
        </group>
      ))}

      {/* Restrained neutral deep-end wall termination (fades into distance fog) */}
      <mesh
        position={[centerX, ceilingHeight / 2, corridorEndZ]}
        material={materials.neutralBack}
      >
        <boxGeometry args={[corridorWidth + 0.2, ceilingHeight + 0.2, 0.12]} />
      </mesh>

      {/* ================================================================
          OVERHEAD "24/7 SERVICE" FASCIA & UPPER GLAZED SPANDREL
         ================================================================ */}
      <group name="overhead-24-7-fascia" position={[centerX, 0, signPlaneZ]}>
        {/* Main signboard structural backing */}
        <mesh position={[0, 2.95, -0.08]} material={materials.plasterWall} castShadow>
          <boxGeometry args={[corridorWidth + 0.12, 0.94, 0.16]} />
        </mesh>
        {/* Photographed 24/7 Service & Facilities Fascia Face (informational signage only) */}
        <mesh
          position={[0, 2.95, 0.005]}
          material={materials.overheadSign}
          onClick={(e) => {
            e.stopPropagation();
            onSelectSignage?.();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverSignage?.(true);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            onHoverSignage?.(false);
          }}
        >
          <planeGeometry args={[corridorWidth + 0.08, 0.9]} />
        </mesh>
        {isSignageHighlighted && (
          <mesh position={[0, 2.95, 0.02]}>
            <planeGeometry args={[corridorWidth + 0.14, 0.96]} />
            <meshStandardMaterial
              color="#C49A62"
              emissive="#C49A62"
              emissiveIntensity={0.4}
              transparent
              opacity={0.22}
            />
          </mesh>
        )}

        {/* Upper white ACP spandrel + frosted upper partition frame (no invented lobby) */}
        <mesh position={[0, 3.6, -0.06]} material={materials.whiteSpandrel}>
          <boxGeometry args={[corridorWidth + 0.12, 0.36, 0.14]} />
        </mesh>
        <mesh position={[1.18, 4.35, -0.06]} material={materials.whiteSpandrel}>
          <boxGeometry args={[0.58, 1.38, 0.14]} />
        </mesh>
        <mesh position={[-0.22, 4.38, -0.08]} material={materials.frostedUpperGlass}>
          <boxGeometry args={[2.22, 1.24, 0.04]} />
        </mesh>
        {/* Backing wall softly enclosing glass aperture so no ungrounded sky bleeds through */}
        <mesh position={[-0.22, 4.38, -0.35]} material={materials.neutralBack}>
          <planeGeometry args={[2.3, 1.35]} />
        </mesh>
      </group>

      {/* ================================================================
          LEFT LOWER-CORRIDOR WALL, UNDER-STAIR RECESS & FIRE EXTINGUISHER
         ================================================================ */}
      <group name="left-corridor-wall">
        {/* Continuous lower corridor left masonry wall behind stairs / into passage */}
        <mesh
          position={[corridorLeftX - 0.06, ceilingHeight / 2, (2.4 + corridorEndZ) / 2]}
          material={materials.plasterWall}
          receiveShadow
        >
          <boxGeometry args={[0.12, ceilingHeight, 2.4 - corridorEndZ]} />
        </mesh>

        {/* Low wall section beneath the foreground sloped stair soffit */}
        <mesh
          position={[corridorLeftX - 0.06, 0.85, 3.65]}
          material={materials.plasterWall}
          receiveShadow
        >
          <boxGeometry args={[0.12, 1.7, 2.5]} />
        </mesh>

        {/* Framed under-stair dark doorway trim near bottom-left (opaque backing) */}
        <group position={[corridorLeftX + 0.005, 0.72, 3.55]}>
          <mesh material={materials.darkMetal}>
            <boxGeometry args={[0.04, 1.44, 0.92]} />
          </mesh>
          <mesh position={[0.015, 0, 0]}>
            <boxGeometry args={[0.02, 1.32, 0.8]} />
            <meshStandardMaterial color="#181C20" roughness={0.85} />
          </mesh>
        </group>

        {/* Safety / informational notices mounted on left passage wall */}
        <mesh
          position={[corridorLeftX + 0.01, 1.48, 2.2]}
          rotation={[0, Math.PI / 2, 0]}
          material={materials.placard}
        >
          <planeGeometry args={[0.42, 0.34]} />
        </mesh>
        <mesh
          position={[corridorLeftX + 0.01, 1.46, 0.95]}
          rotation={[0, Math.PI / 2, 0]}
          material={materials.placard}
        >
          <planeGeometry args={[0.48, 0.36]} />
        </mesh>

        {/* Wall-mounted Red Fire Extinguisher on left wall near threshold */}
        <group name="fire-extinguisher" position={[corridorLeftX + 0.09, 1.24, 1.78]}>
          {/* Cylinder body */}
          <mesh material={materials.extinguisherRed} castShadow>
            <cylinderGeometry args={[0.062, 0.062, 0.42, 14]} />
          </mesh>
          {/* Rounded dome cap */}
          <mesh position={[0, 0.21, 0]} material={materials.extinguisherRed}>
            <sphereGeometry args={[0.062, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          {/* Brushed valve assembly & lever */}
          <mesh position={[0, 0.275, 0]} material={materials.brushedSteel}>
            <cylinderGeometry args={[0.022, 0.026, 0.06, 10]} />
          </mesh>
          <mesh position={[0.02, 0.295, 0.03]} material={materials.darkMetal}>
            <boxGeometry args={[0.08, 0.025, 0.03]} />
          </mesh>
          {/* Black discharge horn alongside cylinder */}
          <mesh position={[0.06, 0.06, 0.03]} material={materials.darkMetal}>
            <cylinderGeometry args={[0.016, 0.011, 0.28, 8]} />
          </mesh>
        </group>
      </group>

      {/* ================================================================
          LEFT CONCRETE STAIRCASE & STAINLESS-STEEL HANDRAIL
         ================================================================ */}
      <group name="left-concrete-staircase">
        {/* Sloped concrete parapet / stringer beam along stair edge */}
        <mesh
          geometry={geometries.stairStringer}
          material={materials.stairConcrete}
          position={[-1.49, 0, 4.9]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
          receiveShadow
        />

        {/* Concrete stair steps & upper landing slab */}
        {stairSteps.map((st) => (
          <mesh
            key={st.key}
            position={[-1.92, st.y - 0.14, st.z]}
            material={materials.stairConcrete}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.88, 0.28, 0.34]} />
          </mesh>
        ))}

        {/* Concrete upper landing platform */}
        <mesh
          position={[-1.92, 2.86, 1.48]}
          material={materials.stairConcrete}
          receiveShadow
        >
          <boxGeometry args={[0.88, 0.26, 1.15]} />
        </mesh>

        {/* Left stairwell outer enclosure wall (neutral, excludes portrait banners) */}
        <mesh
          position={[-2.4, 2.45, 3.0]}
          material={materials.plasterWall}
          receiveShadow
        >
          <boxGeometry args={[0.12, 4.9, 4.0]} />
        </mesh>

        {/* Stainless-steel top handrail & stanchions mounted onto stair stringer */}
        <mesh
          geometry={geometries.stairHandrail}
          material={materials.brushedSteel}
          position={[-1.41, 0, 0]}
          castShadow
        />
        {stairPosts.map(([pz, baseY]) => (
          <mesh
            key={pz}
            position={[-1.41, baseY + 0.19, pz]}
            material={materials.brushedSteel}
            castShadow
          >
            <cylinderGeometry args={[0.018, 0.018, 0.38, 10]} />
          </mesh>
        ))}

        {/* Vertical stainless loop grab-handle at upper glass landing frame */}
        <group position={[-1.41, 3.85, 1.98]}>
          <mesh position={[0, 0.18, 0]} material={materials.brushedSteel}>
            <boxGeometry args={[0.03, 0.44, 0.025]} />
          </mesh>
          <mesh position={[0, 0.18, 0.18]} material={materials.brushedSteel}>
            <boxGeometry args={[0.03, 0.44, 0.025]} />
          </mesh>
          <mesh position={[0, 0.39, 0.09]} material={materials.brushedSteel}>
            <boxGeometry args={[0.03, 0.025, 0.2]} />
          </mesh>
          <mesh position={[0, -0.03, 0.09]} material={materials.brushedSteel}>
            <boxGeometry args={[0.03, 0.025, 0.2]} />
          </mesh>
        </group>
      </group>

      {/* ================================================================
          RIGHT BEIGE-TILED WALL, STEEL HANDRAIL & TWO SLIDING COUNTER WINDOWS
         ================================================================ */}
      <group name="right-tiled-wall">
        {/* Lower beige tiled dado wall */}
        <mesh
          position={[corridorRightX + 0.06, rightTileHeight / 2, flatCenterZ]}
          material={materials.beigeTiles}
          receiveShadow
        >
          <boxGeometry args={[0.12, rightTileHeight, flatLength + 1.2]} />
        </mesh>

        {/* Upper pale sky-blue painted band above beige tiles */}
        <mesh
          position={[
            corridorRightX + 0.06,
            rightTileHeight + (ceilingHeight - rightTileHeight) / 2,
            (4.2 + corridorEndZ) / 2,
          ]}
          material={materials.paleBlueBand}
          receiveShadow
        >
          <boxGeometry args={[0.12, ceilingHeight - rightTileHeight, 4.2 - corridorEndZ]} />
        </mesh>

        {/* Right foreground pier & curb framing entrance threshold */}
        <mesh
          position={[corridorRightX + 0.45, 0.45, 4.42]}
          material={materials.beigeTiles}
          receiveShadow
        >
          <boxGeometry args={[0.72, 0.9, 1.1]} />
        </mesh>
        <mesh position={[1.85, 0.98, 4.3]} material={materials.brushedSteel}>
          <boxGeometry args={[0.78, 0.04, 0.04]} />
        </mesh>

        {/* Right wall stainless-steel tubular grab rail & wall brackets */}
        <mesh
          geometry={geometries.rightWallHandrail}
          material={materials.brushedSteel}
          position={[corridorRightX - 0.08, 0, 0]}
          castShadow
        />
        {rightRailMountsZ.map((mz) => (
          <mesh
            key={mz}
            position={[corridorRightX - 0.04, LOWER_CORRIDOR_PROPORTIONS.rightHandrailY, mz]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.brushedSteel}
          >
            <cylinderGeometry args={[0.014, 0.018, 0.08, 8]} />
          </mesh>
        ))}

        {/* Two sliding glass counter windows inset into pale-blue right wall */}
        {[0.65, -0.85].map((wz) => (
          <group
            key={wz}
            name="sliding-counter-window"
            position={[corridorRightX - 0.005, 1.8, wz]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <mesh material={materials.aluminumFrame}>
              <boxGeometry args={[1.24, 0.7, 0.05]} />
            </mesh>
            <mesh position={[0, 0, 0.028]} material={materials.counterWindow}>
              <planeGeometry args={[1.18, 0.64]} />
            </mesh>
          </group>
        ))}

        {/* High right ceiling-edge red hose reel bracket observed in 100412.png */}
        <group position={[corridorRightX - 0.16, 2.26, 1.48]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.extinguisherRed}>
            <cylinderGeometry args={[0.17, 0.17, 0.1, 16]} />
          </mesh>
        </group>
      </group>

      {/* ================================================================
          TWO UNOCCUPIED PARKED PATIENT TROLLEYS / STRETCHERS
         ================================================================ */}
      {/* Left parked wheeled stretcher trolley (burgundy mattress cushion) */}
      <group name="left-patient-trolley" position={[-0.9, 0, 0.92]}>
        <mesh
          position={[0, 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.contactShadow}
        >
          <planeGeometry args={[0.88, 1.72]} />
        </mesh>
        {/* Mattress pad */}
        <mesh position={[0, 0.72, 0]} material={materials.burgundyCushion} castShadow receiveShadow>
          <boxGeometry args={[0.58, 0.09, 1.38]} />
        </mesh>
        {/* Brushed steel chassis frame */}
        <mesh position={[0, 0.66, 0]} material={materials.brushedSteel}>
          <boxGeometry args={[0.6, 0.04, 1.42]} />
        </mesh>
        {/* Lower tubular cross shelf */}
        <mesh position={[0, 0.25, 0]} material={materials.brushedSteel}>
          <boxGeometry args={[0.52, 0.03, 1.24]} />
        </mesh>
        {/* Head/foot steel end push rails */}
        {[0.71, -0.71].map((ez) => (
          <group key={ez} position={[0, 0, ez]}>
            <mesh position={[-0.27, 0.56, 0]} material={materials.brushedSteel} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.88, 8]} />
            </mesh>
            <mesh position={[0.27, 0.56, 0]} material={materials.brushedSteel} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.88, 8]} />
            </mesh>
            <mesh position={[0, 0.99, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brushedSteel}>
              <cylinderGeometry args={[0.016, 0.016, 0.55, 8]} />
            </mesh>
          </group>
        ))}
        {/* 4 Swivel caster wheels */}
        {[-0.26, 0.26].map((wx) =>
          [-0.64, 0.64].map((wz) => (
            <mesh
              key={`${wx}-${wz}`}
              position={[wx, 0.06, wz]}
              rotation={[0, 0, Math.PI / 2]}
              material={materials.darkMetal}
            >
              <cylinderGeometry args={[0.055, 0.055, 0.03, 10]} />
            </mesh>
          )),
        )}
      </group>

      {/* Right parked wheeled transfer trolley/chair (cobalt-blue upright back cushion) */}
      <group
        name="right-patient-trolley"
        position={[0.96, 0, 0.85]}
        rotation={[0, -0.1, 0]}
      >
        <mesh
          position={[0, 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.contactShadow}
        >
          <planeGeometry args={[0.78, 0.88]} />
        </mesh>
        {/* Tall upright cobalt-blue padded backrest facing corridor */}
        <mesh position={[0, 0.72, 0.22]} material={materials.blueCushion} castShadow receiveShadow>
          <boxGeometry args={[0.5, 0.52, 0.08]} />
        </mesh>
        {/* Seat cushion */}
        <mesh position={[0, 0.45, -0.04]} material={materials.blueCushion} castShadow receiveShadow>
          <boxGeometry args={[0.5, 0.08, 0.48]} />
        </mesh>
        {/* Chrome outer upright frame rails */}
        {[-0.27, 0.27].map((fx) => (
          <group key={fx} position={[fx, 0, 0]}>
            <mesh position={[0, 0.53, 0.22]} material={materials.brushedSteel} castShadow>
              <cylinderGeometry args={[0.015, 0.015, 0.9, 8]} />
            </mesh>
            <mesh position={[0, 0.28, -0.24]} material={materials.brushedSteel} castShadow>
              <cylinderGeometry args={[0.015, 0.015, 0.42, 8]} />
            </mesh>
            <mesh position={[0, 0.58, 0]} material={materials.brushedSteel}>
              <boxGeometry args={[0.025, 0.025, 0.46]} />
            </mesh>
          </group>
        ))}
        {/* Top rear push handle bar */}
        <mesh position={[0, 0.98, 0.22]} rotation={[0, 0, Math.PI / 2]} material={materials.brushedSteel}>
          <cylinderGeometry args={[0.015, 0.015, 0.56, 8]} />
        </mesh>
        {/* Chrome base cross frame */}
        <mesh position={[0, 0.16, 0]} material={materials.brushedSteel}>
          <boxGeometry args={[0.52, 0.03, 0.54]} />
        </mesh>
        {/* 4 Swivel caster wheels */}
        {[-0.25, 0.25].map((wx) =>
          [-0.24, 0.22].map((wz) => (
            <mesh
              key={`${wx}-${wz}`}
              position={[wx, 0.055, wz]}
              rotation={[0, 0, Math.PI / 2]}
              material={materials.darkMetal}
            >
              <cylinderGeometry args={[0.05, 0.05, 0.028, 10]} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}
