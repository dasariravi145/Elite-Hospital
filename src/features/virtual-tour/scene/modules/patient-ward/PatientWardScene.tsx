'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PATIENT_WARD_PROPORTIONS } from './constants';
import { createPatientWardTextures } from './procedural-textures';

interface WardMaterials {
  readonly floorTile: THREE.MeshStandardMaterial;
  readonly ceilingGrid: THREE.MeshStandardMaterial;
  readonly ceilingLed: THREE.MeshStandardMaterial;
  readonly creamWall: THREE.MeshStandardMaterial;
  readonly neutralBack: THREE.MeshStandardMaterial;
  readonly whiteMetal: THREE.MeshStandardMaterial;
  readonly brushedSteel: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly tealMattress: THREE.MeshStandardMaterial;
  readonly stripedSheet: THREE.MeshStandardMaterial;
  readonly pillow: THREE.MeshStandardMaterial;
  readonly acWhite: THREE.MeshStandardMaterial;
  readonly windowPanel: THREE.MeshStandardMaterial;
  readonly darkWood: THREE.MeshStandardMaterial;
  readonly lightWood: THREE.MeshStandardMaterial;
  readonly tanLaminate: THREE.MeshStandardMaterial;
  readonly trunkingGrey: THREE.MeshStandardMaterial;
  readonly medicalUnit: THREE.MeshStandardMaterial;
  readonly ivFluid: THREE.MeshStandardMaterial;
  readonly monitorScreen: THREE.MeshStandardMaterial;
  readonly anatomyChart: THREE.MeshStandardMaterial;
  readonly neutralBoard: THREE.MeshStandardMaterial;
  readonly contactShadow: THREE.MeshBasicMaterial;
}

interface HospitalBedProps {
  readonly position: readonly [number, number, number];
  readonly rotationY?: number;
  readonly inclinedBackrest?: boolean;
  readonly materials: WardMaterials;
}

/**
 * Unoccupied five-position style hospital bed with white tubular frame,
 * collapsible multi-bar safety side rails, teal vinyl mattress, and neat
 * flat yellow-white striped hospital sheet (strictly zero people or clutter).
 */
function HospitalBed({
  position,
  rotationY = 0,
  inclinedBackrest = false,
  materials,
}: HospitalBedProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Grounded contact shadow beneath unoccupied hospital bed frame */}
      <mesh
        position={[0, 0.004, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.contactShadow}
      >
        <planeGeometry args={[2.05, 1.15]} />
      </mesh>
      {/* Main white steel chassis base */}
      <mesh position={[0, 0.54, 0]} material={materials.whiteMetal} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.055, 0.86]} />
      </mesh>
      {/* Lower under-frame cross chassis */}
      <mesh position={[0, 0.22, 0]} material={materials.whiteMetal}>
        <boxGeometry args={[1.22, 0.045, 0.66]} />
      </mesh>
      {/* Scissor/column support legs */}
      {[-0.56, 0.56].map((lx) =>
        [-0.3, 0.3].map((lz) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.38, lz]} material={materials.whiteMetal} castShadow>
            <boxGeometry args={[0.045, 0.32, 0.045]} />
          </mesh>
        )),
      )}
      {/* 4 Swivel caster wheels */}
      {[-0.64, 0.64].map((wx) =>
        [-0.34, 0.34].map((wz) => (
          <mesh
            key={`${wx}-${wz}`}
            position={[wx, 0.055, wz]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.darkMetal}
          >
            <cylinderGeometry args={[0.055, 0.055, 0.032, 10]} />
          </mesh>
        )),
      )}

      {/* Teal-blue mattress & empty striped bedsheet */}
      {inclinedBackrest ? (
        <>
          {/* Flat lower & middle mattress segment */}
          <mesh position={[-0.31, 0.625, 0]} material={materials.tealMattress} castShadow receiveShadow>
            <boxGeometry args={[1.08, 0.11, 0.8]} />
          </mesh>
          {/* Neatly folded empty striped sheet over foot/mid half */}
          <mesh position={[-0.35, 0.684, 0]} material={materials.stripedSheet} receiveShadow>
            <boxGeometry args={[0.96, 0.014, 0.78]} />
          </mesh>
          {/* Inclined empty backrest cushion pivoting upward toward headboard (+X) */}
          <group position={[0.23, 0.57, 0]} rotation={[0, 0, 0.54]}>
            <mesh position={[0.31, 0.055, 0]} material={materials.tealMattress} castShadow receiveShadow>
              <boxGeometry args={[0.62, 0.11, 0.8]} />
            </mesh>
            {/* Empty crisp flat white pillow resting near top of backrest */}
            <mesh position={[0.42, 0.13, 0]} material={materials.pillow} receiveShadow>
              <boxGeometry args={[0.24, 0.045, 0.48]} />
            </mesh>
          </group>
        </>
      ) : (
        <>
          <mesh position={[0, 0.625, 0]} material={materials.tealMattress} castShadow receiveShadow>
            <boxGeometry args={[1.68, 0.11, 0.8]} />
          </mesh>
          <mesh position={[-0.18, 0.684, 0]} material={materials.stripedSheet} receiveShadow>
            <boxGeometry args={[1.26, 0.014, 0.78]} />
          </mesh>
          <mesh position={[0.64, 0.7, 0]} material={materials.pillow} receiveShadow>
            <boxGeometry args={[0.26, 0.05, 0.48]} />
          </mesh>
        </>
      )}

      {/* White tubular headboard (+X) & footboard (-X) with subtle laminate top rail */}
      {[0.89, -0.89].map((ex, idx) => (
        <group key={ex} position={[ex, 0, 0]}>
          <mesh position={[0, 0.78, -0.4]} material={materials.whiteMetal} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.52, 8]} />
          </mesh>
          <mesh position={[0, 0.78, 0.4]} material={materials.whiteMetal} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.52, 8]} />
          </mesh>
          <mesh position={[0, 0.99, 0]} material={materials.tanLaminate} castShadow>
            <boxGeometry args={[0.04, 0.11, 0.78]} />
          </mesh>
          {idx === 0 && (
            <mesh position={[0, 0.78, 0]} material={materials.whiteMetal}>
              <boxGeometry args={[0.035, 0.3, 0.76]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Multi-bar white safety side rails along both long edges */}
      {[-0.445, 0.445].map((rz) => (
        <group key={rz} position={[-0.04, 0, rz]}>
          {[0.72, 0.84, 0.96].map((ry) => (
            <mesh key={ry} position={[0, ry, 0]} material={materials.brushedSteel}>
              <boxGeometry args={[1.18, 0.022, 0.022]} />
            </mesh>
          ))}
          {[-0.5, 0.0, 0.5].map((rx) => (
            <mesh key={rx} position={[rx, 0.76, 0]} material={materials.whiteMetal}>
              <boxGeometry args={[0.024, 0.42, 0.024]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Wall-mounted split AC indoor unit observed on the left wall of `100506.png`.
 */
function SplitAcUnit({
  position,
  materials,
}: {
  readonly position: readonly [number, number, number];
  readonly materials: WardMaterials;
}) {
  return (
    <group position={position}>
      <mesh material={materials.acWhite} castShadow>
        <boxGeometry args={[0.2, 0.28, 0.96]} />
      </mesh>
      <mesh position={[0.102, -0.08, 0]} material={materials.darkMetal}>
        <boxGeometry args={[0.01, 0.025, 0.84]} />
      </mesh>
    </group>
  );
}

/**
 * Stainless-steel IV pole with suspended clear translucent saline bottle/bag and
 * dual infusion/syringe pump units observed on the right side in `100506.png`.
 */
function IvPoleRig({
  position,
  withPumps = false,
  materials,
}: {
  readonly position: readonly [number, number, number];
  readonly withPumps?: boolean;
  readonly materials: WardMaterials;
}) {
  return (
    <group position={position}>
      {/* Contact shadow under stainless IV stand base */}
      <mesh
        position={[0, 0.004, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.contactShadow}
      >
        <planeGeometry args={[0.6, 0.6]} />
      </mesh>
      {/* Weighted caster base */}
      <mesh position={[0, 0.05, 0]} material={materials.brushedSteel}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 12]} />
      </mesh>
      {/* Vertical stainless pole */}
      <mesh position={[0, 1.05, 0]} material={materials.brushedSteel} castShadow>
        <cylinderGeometry args={[0.014, 0.016, 2.0, 10]} />
      </mesh>
      {/* Top hook crossbar */}
      <mesh position={[0, 2.03, 0]} material={materials.brushedSteel}>
        <boxGeometry args={[0.02, 0.02, 0.28]} />
      </mesh>
      {/* Clear unlabelled IV fluid bags */}
      {[-0.1, 0.1].map((hz) => (
        <mesh key={hz} position={[0, 1.88, hz]} material={materials.ivFluid}>
          <boxGeometry args={[0.045, 0.18, 0.095]} />
        </mesh>
      ))}
      {withPumps && (
        <>
          <mesh position={[0, 1.38, 0]} material={materials.medicalUnit} castShadow>
            <boxGeometry args={[0.14, 0.11, 0.2]} />
          </mesh>
          <mesh position={[0, 1.18, 0]} material={materials.medicalUnit} castShadow>
            <boxGeometry args={[0.14, 0.11, 0.2]} />
          </mesh>
        </>
      )}
    </group>
  );
}

/**
 * Reconstructs the empty, privacy-protected multi-bed Patient Ward / ICU
 * documented in `Screenshot 2026-12-18 100506.png`.
 *
 * Strictly zero patients, attendants, staff, personal clothing, bags, or
 * readable patient medical records are included.
 */
export function PatientWardScene() {
  const textures = useMemo(() => createPatientWardTextures(), []);

  const materials = useMemo<WardMaterials>(() => {
    return {
      floorTile: new THREE.MeshStandardMaterial({
        map: textures.floorTileMap,
        roughnessMap: textures.floorTileRoughness,
        roughness: 0.44,
        metalness: 0.04,
        envMapIntensity: 0.95,
      }),
      ceilingGrid: new THREE.MeshStandardMaterial({
        map: textures.ceilingGridMap,
        roughness: 0.82,
        metalness: 0.01,
      }),
      ceilingLed: new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#F5FAFF',
        emissiveIntensity: 1.05,
        roughness: 0.22,
      }),
      creamWall: new THREE.MeshStandardMaterial({
        color: '#EAE3CE',
        roughness: 0.86,
        metalness: 0.01,
      }),
      neutralBack: new THREE.MeshStandardMaterial({
        color: '#DED8C8',
        roughness: 0.9,
      }),
      whiteMetal: new THREE.MeshStandardMaterial({
        color: '#ECEEEB',
        roughness: 0.34,
        metalness: 0.22,
      }),
      brushedSteel: new THREE.MeshStandardMaterial({
        color: '#CFD7DE',
        roughness: 0.18,
        metalness: 0.88,
        envMapIntensity: 1.28,
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: '#2A3036',
        roughness: 0.45,
        metalness: 0.55,
      }),
      tealMattress: new THREE.MeshStandardMaterial({
        color: '#3B8CA2',
        roughness: 0.42,
        metalness: 0.05,
      }),
      stripedSheet: new THREE.MeshStandardMaterial({
        map: textures.stripedSheetMap,
        roughness: 0.84,
        metalness: 0.0,
      }),
      pillow: new THREE.MeshStandardMaterial({
        color: '#F4F3EE',
        roughness: 0.78,
        metalness: 0.0,
      }),
      acWhite: new THREE.MeshStandardMaterial({
        color: '#F0EFEA',
        roughness: 0.4,
        metalness: 0.05,
      }),
      windowPanel: new THREE.MeshStandardMaterial({
        map: textures.windowBlindsBarsMap,
        emissive: '#EAF2F8',
        emissiveMap: textures.windowBlindsBarsMap,
        emissiveIntensity: 0.26,
        roughness: 0.28,
      }),
      darkWood: new THREE.MeshStandardMaterial({
        map: textures.woodenCabinetMap,
        roughness: 0.56,
        metalness: 0.04,
      }),
      lightWood: new THREE.MeshStandardMaterial({
        map: textures.lightWoodDoorMap,
        roughness: 0.52,
        metalness: 0.04,
      }),
      tanLaminate: new THREE.MeshStandardMaterial({
        color: '#B59B78',
        roughness: 0.46,
        metalness: 0.05,
      }),
      trunkingGrey: new THREE.MeshStandardMaterial({
        color: '#C7C9C5',
        roughness: 0.52,
        metalness: 0.12,
      }),
      medicalUnit: new THREE.MeshStandardMaterial({
        color: '#EAE9E4',
        roughness: 0.38,
        metalness: 0.12,
      }),
      ivFluid: new THREE.MeshStandardMaterial({
        color: '#DCE9EE',
        roughness: 0.18,
        transparent: true,
        opacity: 0.72,
      }),
      monitorScreen: new THREE.MeshStandardMaterial({
        map: textures.monitorScreenMap,
        emissive: '#FFFFFF',
        emissiveMap: textures.monitorScreenMap,
        emissiveIntensity: 0.45,
        roughness: 0.22,
      }),
      anatomyChart: new THREE.MeshStandardMaterial({
        map: textures.anatomyChartMap,
        roughness: 0.58,
      }),
      neutralBoard: new THREE.MeshStandardMaterial({
        map: textures.neutralBoardMap,
        roughness: 0.58,
      }),
      contactShadow: new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      textures.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [textures, materials]);

  const {
    wardLeftX,
    wardRightX,
    wardWidth,
    wardFrontZ,
    wardBackZ,
    ceilingHeight,
  } = PATIENT_WARD_PROPORTIONS;

  const lengthZ = wardFrontZ - wardBackZ;
  const centerZ = (wardFrontZ + wardBackZ) / 2;

  return (
    <group name="patient-ward-root">
      {/* ================================================================
          ROOM FLOOR, DROP CEILING GRID & RECESSED LED TROFFERS
         ================================================================ */}
      <mesh
        position={[0, 0, centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.floorTile}
        receiveShadow
      >
        <planeGeometry args={[wardWidth, lengthZ]} />
      </mesh>

      <mesh
        position={[0, ceilingHeight, centerZ]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.ceilingGrid}
        receiveShadow
      >
        <planeGeometry args={[wardWidth, lengthZ]} />
      </mesh>

      {/* Subtle architectural ceiling beam runs & recessed white LED panels */}
      {[-1.2, 1.2].map((bx) => (
        <mesh key={bx} position={[bx, ceilingHeight - 0.03, centerZ]} material={materials.creamWall}>
          <boxGeometry args={[0.16, 0.06, lengthZ]} />
        </mesh>
      ))}
      {[-1.6, 1.6].map((lx) =>
        [2.2, -0.4, -2.8].map((lz) => (
          <mesh
            key={`${lx}-${lz}`}
            position={[lx, ceilingHeight - 0.015, lz]}
            material={materials.ceilingLed}
          >
            <boxGeometry args={[0.56, 0.02, 0.56]} />
          </mesh>
        )),
      )}

      {/* ================================================================
          LEFT WALL: CREAM PLASTER, 2 SPLIT ACs, SLIDING WINDOWS & TRUNKING
         ================================================================ */}
      <mesh
        position={[wardLeftX - 0.06, ceilingHeight / 2, centerZ]}
        material={materials.creamWall}
        receiveShadow
      >
        <boxGeometry args={[0.12, ceilingHeight, lengthZ]} />
      </mesh>

      {/* Two wall-mounted split AC indoor units */}
      <SplitAcUnit position={[wardLeftX + 0.1, 2.58, 2.5]} materials={materials} />
      <SplitAcUnit position={[wardLeftX + 0.1, 2.56, -1.65]} materials={materials} />

      {/* Horizontal sliding windows with grilles and Venetian blinds */}
      <mesh
        position={[wardLeftX + 0.01, 1.82, 1.65]}
        rotation={[0, Math.PI / 2, 0]}
        material={materials.windowPanel}
      >
        <planeGeometry args={[2.15, 1.02]} />
      </mesh>
      <mesh
        position={[wardLeftX + 0.01, 1.82, -1.9]}
        rotation={[0, Math.PI / 2, 0]}
        material={materials.windowPanel}
      >
        <planeGeometry args={[1.3, 0.92]} />
      </mesh>

      {/* Horizontal electrical & oxygen service trunking along left headwall */}
      <mesh position={[wardLeftX + 0.025, 1.18, 0.55]} material={materials.trunkingGrey}>
        <boxGeometry args={[0.05, 0.1, 6.2]} />
      </mesh>
      {/* Left-bedside multiparameter patient monitor on wall stand (zero PHI) */}
      <group position={[wardLeftX + 0.35, 1.48, 2.85]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, -0.45, 0]} material={materials.brushedSteel}>
          <cylinderGeometry args={[0.018, 0.022, 0.9, 8]} />
        </mesh>
        <mesh material={materials.medicalUnit} castShadow>
          <boxGeometry args={[0.09, 0.28, 0.34]} />
        </mesh>
        <mesh position={[0.048, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.monitorScreen}>
          <planeGeometry args={[0.29, 0.22]} />
        </mesh>
      </group>

      {/* ================================================================
          RIGHT WALL: CREAM PLASTER, SERVICE TRUNKING, RACK & IV EQUIPMENT
         ================================================================ */}
      <mesh
        position={[wardRightX + 0.06, ceilingHeight / 2, centerZ]}
        material={materials.creamWall}
        receiveShadow
      >
        <boxGeometry args={[0.12, ceilingHeight, lengthZ]} />
      </mesh>

      {/* Horizontal electrical & medical oxygen trunking along right headwall */}
      <mesh position={[wardRightX - 0.025, 1.24, 0.35]} material={materials.trunkingGrey}>
        <boxGeometry args={[0.05, 0.11, 6.4]} />
      </mesh>
      {/* Discrete headwall outlet sockets aligned only beside photographed right-side beds */}
      {[2.3, 0.05, -1.95].map((bz) => (
        <group key={bz} position={[wardRightX - 0.06, 1.24, bz]}>
          <mesh material={materials.whiteMetal}>
            <boxGeometry args={[0.03, 0.08, 0.26]} />
          </mesh>
        </group>
      ))}

      {/* Wall-mounted dark equipment shelf & upper white infusion/monitor unit (right foreground) */}
      <group name="right-medical-rack" position={[wardRightX - 0.22, 0, 2.85]}>
        <mesh position={[0, 2.18, 0]} material={materials.darkMetal} castShadow>
          <boxGeometry args={[0.36, 0.03, 0.44]} />
        </mesh>
        <mesh position={[0, 2.34, 0]} material={materials.medicalUnit} castShadow>
          <boxGeometry args={[0.24, 0.28, 0.32]} />
        </mesh>
        <mesh position={[0, 1.84, -0.45]} material={materials.darkMetal}>
          <boxGeometry args={[0.06, 0.04, 1.25]} />
        </mesh>
      </group>

      {/* Right-bedside multiparameter monitor (abstract waveform display only) */}
      <group position={[wardRightX - 0.28, 1.56, 1.48]} rotation={[0, -0.35, 0]}>
        <mesh material={materials.medicalUnit} castShadow>
          <boxGeometry args={[0.09, 0.24, 0.3]} />
        </mesh>
        <mesh position={[-0.048, 0, 0]} rotation={[0, -Math.PI / 2, 0]} material={materials.monitorScreen}>
          <planeGeometry args={[0.26, 0.19]} />
        </mesh>
      </group>

      {/* Visible stainless-steel IV poles & infusion pumps along right bay */}
      <IvPoleRig position={[wardRightX - 0.32, 0, 2.7]} withPumps materials={materials} />
      <IvPoleRig position={[wardRightX - 0.35, 0, 1.2]} materials={materials} />

      {/* ================================================================
          FIVE UNOCCUPIED HOSPITAL BEDS (3 RIGHT BAY, 2 LEFT BAY)
         ================================================================ */}
      {/* Right-side foreground bed with elevated empty backrest (Bed R1) */}
      <HospitalBed
        position={[1.42, 0, 2.28]}
        rotationY={0}
        inclinedBackrest
        materials={materials}
      />
      {/* Right-side middle & rear empty beds (Bed R2, Bed R3) */}
      <HospitalBed position={[1.42, 0, 0.05]} rotationY={0} materials={materials} />
      <HospitalBed position={[1.42, 0, -1.95]} rotationY={0} materials={materials} />

      {/* Left-side foreground & background empty beds (Bed L1, Bed L2) */}
      <HospitalBed position={[-1.5, 0, 2.05]} rotationY={Math.PI} materials={materials} />
      <HospitalBed position={[-1.5, 0, -0.45]} rotationY={Math.PI} materials={materials} />

      {/* Overbed table positioned cleanly by foreground Bed R1 (cleared empty surface) */}
      <group name="overbed-table" position={[0.45, 0, 2.45]}>
        <mesh
          position={[-0.08, 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.contactShadow}
        >
          <planeGeometry args={[0.72, 0.55]} />
        </mesh>
        <mesh position={[0, 0.96, 0]} material={materials.tanLaminate} castShadow receiveShadow>
          <boxGeometry args={[0.68, 0.032, 0.38]} />
        </mesh>
        <mesh position={[-0.29, 0.49, 0]} material={materials.whiteMetal} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.94, 8]} />
        </mesh>
        <mesh position={[-0.08, 0.04, 0]} material={materials.whiteMetal}>
          <boxGeometry args={[0.48, 0.03, 0.34]} />
        </mesh>
      </group>

      {/* ================================================================
          REAR WALL: NURSING DESK, OVERHEAD CABINETS, WOOD DOORS & CUPBOARD
         ================================================================ */}
      <group name="rear-ward-wall" position={[0, 0, wardBackZ]}>
        {/* Rear cream wall */}
        <mesh position={[0, ceilingHeight / 2, -0.06]} material={materials.creamWall} receiveShadow>
          <boxGeometry args={[wardWidth, ceilingHeight, 0.12]} />
        </mesh>

        {/* Back-left corner dark locker cabinet */}
        <mesh position={[-2.32, 1.05, 0.24]} material={materials.darkWood} castShadow receiveShadow>
          <boxGeometry args={[0.56, 2.1, 0.44]} />
        </mesh>

        {/* Back-left closed flush wooden door */}
        <mesh position={[-1.56, 1.06, 0.03]} material={materials.lightWood} receiveShadow>
          <boxGeometry args={[0.84, 2.12, 0.05]} />
        </mesh>

        {/* Center-back wooden nursing desk (empty cleared surface — zero seated person) */}
        <group name="nursing-desk" position={[-0.4, 0, 0.92]}>
          <mesh
            position={[0, 0.004, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={materials.contactShadow}
          >
            <planeGeometry args={[2.0, 0.92]} />
          </mesh>
          <mesh position={[0, 0.48, 0]} material={materials.darkWood} castShadow receiveShadow>
            <boxGeometry args={[1.65, 0.96, 0.62]} />
          </mesh>
          {/* Low counter top overhang ledge */}
          <mesh position={[0, 0.98, 0]} material={materials.tanLaminate}>
            <boxGeometry args={[1.7, 0.04, 0.66]} />
          </mesh>
        </group>

        {/* Neutral unreadable dry-erase chart behind desk */}
        <mesh position={[-0.42, 1.46, 0.02]} material={materials.neutralBoard}>
          <planeGeometry args={[0.78, 0.56]} />
        </mesh>

        {/* Dark-brown overhead wall cabinets above nursing desk */}
        <group position={[-0.36, 2.08, 0.18]}>
          <mesh material={materials.darkWood} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.56, 0.34]} />
          </mesh>
          {/* Neutral white box silhouette atop cabinet */}
          <mesh position={[-0.46, 0.4, 0]} material={materials.medicalUnit}>
            <boxGeometry args={[0.36, 0.22, 0.26]} />
          </mesh>
          {/* Small unlabelled dark frame resting centrally atop overhead cabinet */}
          <mesh position={[0.08, 0.44, 0]} material={materials.darkWood}>
            <boxGeometry args={[0.26, 0.32, 0.04]} />
          </mesh>
        </group>

        {/* Center-right closed flush honey-oak wooden door */}
        <mesh position={[0.68, 1.07, 0.03]} material={materials.lightWood} receiveShadow>
          <boxGeometry args={[0.88, 2.14, 0.05]} />
        </mesh>

        {/* Back-right tall dark-brown storage cupboard with unreadable reference charts */}
        <group name="back-right-cupboard" position={[1.82, 0, 0.26]}>
          <mesh position={[0, 1.1, 0]} material={materials.darkWood} castShadow receiveShadow>
            <boxGeometry args={[1.1, 2.2, 0.48]} />
          </mesh>
          {/* Unreadable medical/anatomy schematic chart pinned to upper cupboard door */}
          <mesh position={[-0.24, 1.72, 0.245]} material={materials.anatomyChart}>
            <planeGeometry args={[0.42, 0.52]} />
          </mesh>
          {/* Secondary neutral unreadable instruction sheets pinned beside chart */}
          <mesh position={[0.24, 1.76, 0.245]} material={materials.neutralBoard}>
            <planeGeometry args={[0.36, 0.42]} />
          </mesh>
          <mesh position={[0.22, 1.24, 0.245]} material={materials.neutralBoard}>
            <planeGeometry args={[0.34, 0.36]} />
          </mesh>
          {/* Storage boxes stacked neatly atop cupboard */}
          <mesh position={[-0.18, 2.34, 0]} material={materials.medicalUnit}>
            <boxGeometry args={[0.42, 0.26, 0.34]} />
          </mesh>
          <mesh position={[0.28, 2.32, 0]} material={materials.tanLaminate}>
            <boxGeometry args={[0.38, 0.22, 0.32]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
