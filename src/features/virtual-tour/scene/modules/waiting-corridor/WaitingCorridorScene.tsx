'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WAITING_CORRIDOR_PROPORTIONS } from './constants';
import { createWaitingCorridorTextures } from './procedural-textures';

export interface WaitingCorridorSceneProps {
  readonly slidingDoorOpen?: boolean;
  readonly prefersReducedMotion?: boolean;
  readonly isDoorHighlighted?: boolean;
  readonly onToggleDoor?: () => void;
  readonly onHoverDoor?: (hovered: boolean) => void;
}

/**
 * Creates one contoured metallic hospital bench seat shell profile extruded across `seatWidth`.
 */
function createBenchSeatShellGeometry(seatWidth = 0.46): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Cross-section in (depth X, height Y) facing +X
  s.moveTo(0.0, 0.42);
  s.quadraticCurveTo(0.03, 0.14, 0.08, 0.05);
  s.quadraticCurveTo(0.16, 0.0, 0.36, 0.01);
  s.quadraticCurveTo(0.45, 0.02, 0.48, -0.04);
  s.lineTo(0.44, -0.055);
  s.quadraticCurveTo(0.36, -0.02, 0.15, -0.03);
  s.quadraticCurveTo(0.04, -0.02, -0.02, 0.09);
  s.quadraticCurveTo(-0.04, 0.25, -0.04, 0.42);
  s.closePath();

  const geom = new THREE.ExtrudeGeometry(s, {
    depth: seatWidth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 12,
  });
  // Center along seat width (Z axis)
  geom.translate(0, 0, -seatWidth / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates the curved chrome loop armrest silhouette visible on the ends of the waiting bench.
 */
function createChromeArmrestGeometry(): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.03, 0),
    new THREE.Vector3(0.08, 0.19, 0),
    new THREE.Vector3(0.24, 0.21, 0),
    new THREE.Vector3(0.38, 0.16, 0),
    new THREE.Vector3(0.35, 0.02, 0),
  ]);
  return new THREE.TubeGeometry(path, 20, 0.018, 10, false);
}

/**
 * Reconstructs the photographed waiting and consultation corridor from
 * `Screenshot 2026-12-18 100152.png`.
 *
 * Unknown areas (opposite right-hand corridor wall, rooms behind the partition,
 * full ceiling span, and exact corridor dimensions) remain unmodelled behind
 * a restrained neutral termination.
 */
export function WaitingCorridorScene({
  slidingDoorOpen = false,
  prefersReducedMotion = false,
  isDoorHighlighted = false,
  onToggleDoor,
  onHoverDoor,
}: WaitingCorridorSceneProps = {}) {
  const textures = useMemo(() => createWaitingCorridorTextures(), []);
  const slidingDoorGroupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const grp = slidingDoorGroupRef.current;
    if (!grp) {
      return;
    }
    const targetZ = slidingDoorOpen ? -0.84 : 0;
    if (prefersReducedMotion) {
      grp.position.z = targetZ;
      return;
    }
    const alpha = 1 - Math.exp(-7.5 * Math.min(delta, 0.05));
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, alpha);
  });

  const geometries = useMemo(() => {
    return {
      benchSeatShell: createBenchSeatShellGeometry(0.47),
      chromeArmrest: createChromeArmrestGeometry(),
    };
  }, []);

  const materials = useMemo(() => {
    const floorTile = new THREE.MeshStandardMaterial({
      map: textures.floorTileMap,
      roughnessMap: textures.floorTileRoughness,
      bumpMap: textures.floorTileBump,
      bumpScale: 0.008,
      roughness: 0.24,
      metalness: 0.1,
      envMapIntensity: 1.25,
    });

    const whitePartitionFrame = new THREE.MeshStandardMaterial({
      color: '#F1F3F6',
      roughness: 0.42,
      metalness: 0.08,
    });

    const partitionLowerPanel = new THREE.MeshStandardMaterial({
      color: '#E6EAEF',
      roughness: 0.55,
      metalness: 0.04,
    });

    const latticeTransom = new THREE.MeshStandardMaterial({
      map: textures.latticeTransomMap,
      roughness: 0.45,
      metalness: 0.05,
    });

    const brushedSteelSeat = new THREE.MeshStandardMaterial({
      color: '#C2CACF',
      roughness: 0.22,
      metalness: 0.84,
      envMapIntensity: 1.25,
    });

    const polishedChrome = new THREE.MeshStandardMaterial({
      color: '#E4E9EE',
      roughness: 0.12,
      metalness: 0.94,
      envMapIntensity: 1.45,
    });

    const darkFrameBar = new THREE.MeshStandardMaterial({
      color: '#2B3036',
      roughness: 0.55,
      metalness: 0.35,
    });

    const darkDeskWood = new THREE.MeshStandardMaterial({
      color: '#25262B',
      roughness: 0.6,
      metalness: 0.08,
    });

    const ceilingWhite = new THREE.MeshStandardMaterial({
      color: '#F3F5F7',
      roughness: 0.8,
      metalness: 0.02,
    });

    const neutralEndWall = new THREE.MeshStandardMaterial({
      color: '#D5D8DC',
      roughness: 0.78,
      metalness: 0.02,
    });

    const ledPanelEmissive = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#F4F8FF',
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });

    const contactShadow = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    return {
      floorTile,
      whitePartitionFrame,
      partitionLowerPanel,
      latticeTransom,
      brushedSteelSeat,
      polishedChrome,
      darkFrameBar,
      darkDeskWood,
      ceilingWhite,
      neutralEndWall,
      ledPanelEmissive,
      contactShadow,
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      textures.dispose();
      geometries.benchSeatShell.dispose();
      geometries.chromeArmrest.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [textures, geometries, materials]);

  const wallX = WAITING_CORRIDOR_PROPORTIONS.partitionX;
  const corridorLen =
    WAITING_CORRIDOR_PROPORTIONS.corridorStartZ - WAITING_CORRIDOR_PROPORTIONS.corridorEndZ;
  const corridorCenterZ =
    (WAITING_CORRIDOR_PROPORTIONS.corridorStartZ + WAITING_CORRIDOR_PROPORTIONS.corridorEndZ) / 2;
  const floorWidth =
    WAITING_CORRIDOR_PROPORTIONS.visibleFloorMaxX - WAITING_CORRIDOR_PROPORTIONS.visibleFloorMinX;
  const floorCenterX =
    (WAITING_CORRIDOR_PROPORTIONS.visibleFloorMinX + WAITING_CORRIDOR_PROPORTIONS.visibleFloorMaxX) / 2;

  // Partition vertical posts dividing photographed bays along the left wall
  const partitionPostZ = [4.95, 3.05, 1.1, -0.85, -2.65, -4.15, -5.55];

  return (
    <group name="elite-hospital-waiting-corridor">
      {/* Glossy Stone/Tile Floor with Diagonal Cream Diamond Inlay (photographed corridor strip only) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[floorCenterX, 0, corridorCenterZ]}
        receiveShadow
        material={materials.floorTile}
      >
        <planeGeometry args={[floorWidth, corridorLen]} />
      </mesh>

      {/* Subtle Partial Ceiling Strip Over Photographed Corridor with Flush LED Panels */}
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        position={[floorCenterX, WAITING_CORRIDOR_PROPORTIONS.ceilingHeight, corridorCenterZ]}
        material={materials.ceilingWhite}
      >
        <planeGeometry args={[floorWidth, corridorLen]} />
      </mesh>
      {[2.0, -1.8, -4.4].map((lz) => (
        <mesh
          key={lz}
          rotation={[Math.PI / 2, 0, 0]}
          position={[wallX + 1.05, WAITING_CORRIDOR_PROPORTIONS.ceilingHeight - 0.01, lz]}
          material={materials.ledPanelEmissive}
        >
          <planeGeometry args={[0.62, 0.62]} />
        </mesh>
      ))}

      {/* ================================================================
          LEFT MODULAR PARTITION WALL (x = -1.65, Facing +X)
         ================================================================ */}
      <group name="left-modular-partition" position={[wallX, 0, 0]}>
        {/* Continuous lower solid partition panels beneath waist rail */}
        <mesh
          position={[-0.04, 0.52, corridorCenterZ]}
          receiveShadow
          material={materials.partitionLowerPanel}
        >
          <boxGeometry args={[0.08, 1.04, corridorLen]} />
        </mesh>

        {/* Horizontal waist rail (y = 1.05), top transom rail (y = 2.52), ceiling rail */}
        <mesh position={[0, 1.05, corridorCenterZ]} material={materials.whitePartitionFrame} castShadow>
          <boxGeometry args={[0.1, 0.08, corridorLen]} />
        </mesh>
        <mesh position={[0, 2.52, corridorCenterZ]} material={materials.whitePartitionFrame} castShadow>
          <boxGeometry args={[0.1, 0.08, corridorLen]} />
        </mesh>
        <mesh position={[0, 3.01, corridorCenterZ]} material={materials.whitePartitionFrame}>
          <boxGeometry args={[0.1, 0.08, corridorLen]} />
        </mesh>

        {/* Vertical aluminum/white partition frame uprights */}
        {partitionPostZ.map((pz) => (
          <mesh
            key={pz}
            position={[0, 1.525, pz]}
            material={materials.whitePartitionFrame}
            castShadow
          >
            <boxGeometry args={[0.11, 3.05, 0.09]} />
          </mesh>
        ))}

        {/* Translucent Diamond-Lattice Transoms along ceiling bays 1-4 (z = +4.95 .. -2.65) */}
        <mesh
          position={[0.005, 2.77, 1.15]}
          rotation={[0, Math.PI / 2, 0]}
          material={materials.latticeTransom}
        >
          <planeGeometry args={[7.6, 0.42]} />
        </mesh>

        {/* BAY 1 (z = +4.95 .. +3.05): "MYSTERY OF BEAUTY by Leonardo Da Vinci" Poster */}
        <mesh position={[0.01, 1.79, 4.0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.82, 1.38]} />
          <meshStandardMaterial map={textures.mysteryPosterMap} roughness={0.35} />
        </mesh>

        {/* BAY 2 (z = +3.05 .. +1.10): 5 Framed Monochrome Prints + "OPEN -> SLIDE DOOR" */}
        {/* Opaque frosted privacy liner behind Bay 2 aperture so opening reveals ZERO unseen room */}
        <mesh position={[-0.025, 1.44, 2.075]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.84, 2.08]} />
          <meshStandardMaterial color="#DCE4EC" roughness={0.62} />
        </mesh>

        {/* Verified Sliding Glass Door moving strictly along Bay 2-to-Bay 3 modular track */}
        <group
          ref={slidingDoorGroupRef}
          name="waiting-sliding-door-panel"
          onClick={(e) => {
            e.stopPropagation();
            onToggleDoor?.();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverDoor?.(true);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            onHoverDoor?.(false);
          }}
        >
          {/* Subtle upper door sash strip resting on partition track */}
          <mesh position={[0.022, 1.79, 2.075]} material={materials.whitePartitionFrame}>
            <boxGeometry args={[0.04, 1.42, 1.88]} />
          </mesh>
          <mesh position={[0.044, 1.79, 2.075]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.84, 1.38]} />
            <meshStandardMaterial map={textures.slideDoorArtMap} roughness={0.38} />
          </mesh>
          {/* Lower white panel backing on moving door leaf */}
          <mesh position={[0.022, 0.56, 2.075]} material={materials.partitionLowerPanel}>
            <boxGeometry args={[0.04, 1.0, 1.88]} />
          </mesh>
          <mesh position={[0.06, 0.96, 2.15]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.08, 0.14]} />
            <meshStandardMaterial map={textures.slideDoorDecalMap} roughness={0.45} />
          </mesh>
          {isDoorHighlighted && (
            <mesh position={[0.065, 1.45, 2.075]}>
              <boxGeometry args={[0.018, 2.04, 1.9]} />
              <meshStandardMaterial
                color="#C49A62"
                emissive="#C49A62"
                emissiveIntensity={0.42}
                transparent
                opacity={0.28}
              />
            </mesh>
          )}
        </group>

        {/* BAY 3 (z = +1.10 .. -0.85): 4 Framed Monochrome Prints (2x2 behind bench) */}
        <mesh position={[0.01, 1.79, 0.125]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.84, 1.38]} />
          <meshStandardMaterial map={textures.fourPrintGalleryMap} roughness={0.38} />
        </mesh>

        {/* BAY 4 (z = -0.85 .. -2.65): "Know Your Skin Type?" Dermatology Educational Chart */}
        <mesh position={[0.01, 1.79, -1.75]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.7, 1.38]} />
          <meshStandardMaterial map={textures.skinTypeChartMap} roughness={0.42} />
        </mesh>

        {/* BAYS 5 & 6 (z = -2.65 .. -5.55): Frosted Consultation Partition Panels (no fabricated doctor names) */}
        <mesh position={[0.01, 1.79, -3.4]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.4, 1.38]} />
          <meshStandardMaterial map={textures.frostedPanelMap} roughness={0.32} />
        </mesh>
        <mesh position={[0.01, 1.79, -4.85]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.3, 1.38]} />
          <meshStandardMaterial map={textures.frostedPanelMap} roughness={0.32} />
        </mesh>
        {/* Plain frosted upper transoms above consultation bays */}
        <mesh position={[0.01, 2.77, -3.4]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.4, 0.42]} />
          <meshStandardMaterial color="#E6ECF2" roughness={0.35} />
        </mesh>
        <mesh position={[0.01, 2.77, -4.85]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.3, 0.42]} />
          <meshStandardMaterial color="#E6ECF2" roughness={0.35} />
        </mesh>
      </group>

      {/* ================================================================
          ONE 3-SEATER CURVED SILVER/CHROME WAITING BENCH (Against Bays 3–4)
         ================================================================ */}
      <group
        name="waiting-bench-3-seater"
        position={[wallX + 0.42, 0, WAITING_CORRIDOR_PROPORTIONS.benchCenterZ]}
      >
        {/* Grounded soft contact shadow under chrome bench frame */}
        <mesh
          position={[0.2, 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.contactShadow}
        >
          <planeGeometry args={[0.85, 1.95]} />
        </mesh>
        {/* Horizontal structural support beam under seats */}
        <mesh position={[0.21, 0.33, 0]} material={materials.darkFrameBar} castShadow>
          <boxGeometry args={[0.06, 0.055, 1.56]} />
        </mesh>

        {/* Two inverted-Y chrome bench legs */}
        {[-0.45, 0.45].map((lz) => (
          <group key={lz} position={[0.22, 0, lz]}>
            <mesh position={[0, 0.03, 0]} material={materials.polishedChrome} castShadow>
              <boxGeometry args={[0.52, 0.035, 0.05]} />
            </mesh>
            <mesh position={[0, 0.19, 0]} material={materials.polishedChrome} castShadow>
              <boxGeometry args={[0.07, 0.3, 0.045]} />
            </mesh>
          </group>
        ))}

        {/* Three individual contoured silver/chrome waiting bench seat shells */}
        {[0.53, 0.0, -0.53].map((sz) => (
          <mesh
            key={sz}
            geometry={geometries.benchSeatShell}
            material={materials.brushedSteelSeat}
            position={[0.03, 0.41, sz]}
            castShadow
            receiveShadow
          />
        ))}

        {/* Chrome curved loop armrests at left (+Z) and right (-Z) bench ends */}
        {[-0.8, 0.8].map((az) => (
          <mesh
            key={az}
            geometry={geometries.chromeArmrest}
            material={materials.polishedChrome}
            position={[0.02, 0.38, az]}
            castShadow
          />
        ))}
      </group>

      {/* ================================================================
          FOREGROUND SMALL DARK DESK EDGE & FRAMED CERTIFICATE (Bottom-Left)
         ================================================================ */}
      <group name="foreground-small-desk-edge" position={[wallX + 0.42, 0, 4.45]}>
        <mesh
          position={[0, 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.contactShadow}
        >
          <planeGeometry args={[0.92, 0.8]} />
        </mesh>
        <mesh position={[0, 0.34, 0]} material={materials.darkDeskWood} castShadow receiveShadow>
          <boxGeometry args={[0.68, 0.68, 0.56]} />
        </mesh>
        {/* Framed certificate resting at slight tilt */}
        <group position={[0.04, 0.9, 0.02]} rotation={[0.08, 0.55, -0.14]}>
          <mesh material={materials.darkFrameBar} castShadow>
            <boxGeometry args={[0.36, 0.46, 0.028]} />
          </mesh>
          <mesh position={[0, 0, 0.016]}>
            <planeGeometry args={[0.31, 0.41]} />
            <meshStandardMaterial map={textures.certificateMap} roughness={0.45} />
          </mesh>
        </group>
      </group>

      {/* ================================================================
          CORRIDOR END WALL: LORD VENKATESWARA MURAL & DARK ALTAR CABINET
         ================================================================ */}
      <group name="corridor-end-mural" position={[0, 0, WAITING_CORRIDOR_PROPORTIONS.corridorEndZ]}>
        {/* Restrained end termination wall spanning visible corridor end */}
        <mesh position={[floorCenterX, 1.525, -0.06]} material={materials.neutralEndWall} receiveShadow>
          <boxGeometry args={[floorWidth, 3.05, 0.12]} />
        </mesh>

        {/* Illuminated Lord Venkateswara wall mural at end of corridor */}
        <mesh position={[0.15, 1.68, 0.01]} castShadow>
          <planeGeometry args={[2.15, 2.55]} />
          <meshStandardMaterial
            map={textures.endMuralMap}
            emissive="#FFF5D6"
            emissiveMap={textures.endMuralMap}
            emissiveIntensity={0.28}
            roughness={0.42}
          />
        </mesh>
        {/* Dark mural frame trim */}
        <mesh position={[0.15, 2.97, 0.02]} material={materials.darkFrameBar}>
          <boxGeometry args={[2.22, 0.06, 0.04]} />
        </mesh>

        {/* Compact dark altar/cabinet directly beneath the mural */}
        <group position={[0.35, 0, 0.24]}>
          <mesh
            position={[0, 0.004, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={materials.contactShadow}
          >
            <planeGeometry args={[1.35, 0.65]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} material={materials.darkDeskWood} castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.6, 0.38]} />
          </mesh>
          {/* Small devotional framed picture resting on top of the altar cabinet */}
          <mesh position={[0.08, 0.72, -0.02]} material={materials.darkFrameBar} castShadow>
            <boxGeometry args={[0.24, 0.22, 0.03]} />
          </mesh>
          <mesh position={[0.08, 0.72, 0.0]}>
            <planeGeometry args={[0.2, 0.18]} />
            <meshStandardMaterial map={textures.endMuralMap} roughness={0.4} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
