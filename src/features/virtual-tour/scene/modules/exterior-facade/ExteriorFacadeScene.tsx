'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { SceneInteractionId } from '../../../types';
import { EXTERIOR_PROPORTIONS } from './constants';
import {
  createCurvedFacadePanelGeometry,
  createCurvedSurfaceSheetGeometry,
  createMedicalCrossMarkGeometry,
  evaluateCurvedBayZ,
} from './curved-bay-geometry';
import { createExteriorProceduralTextures } from './procedural-textures';

const CURVED_HALF_SPAN = EXTERIOR_PROPORTIONS.centerCurvedBay.maxX;
const CURVED_BULGE = EXTERIOR_PROPORTIONS.centerCurvedBay.bulgeDepth;

function FlatFourPaneWindow({
  centerX,
  centerY,
  width,
  height,
  frameMaterial,
  glassMaterial,
}: {
  readonly centerX: number;
  readonly centerY: number;
  readonly width: number;
  readonly height: number;
  readonly frameMaterial: THREE.Material;
  readonly glassMaterial: THREE.Material;
}) {
  const frameThickness = 0.055;
  const mullionThickness = 0.036;

  return (
    <group position={[centerX, centerY, -0.05]}>
      {/* Dark-tinted reflective glass pane */}
      <mesh material={glassMaterial} position={[0, 0, -0.02]}>
        <planeGeometry args={[width, height]} />
      </mesh>
      {/* Outer perimeter frame */}
      <mesh material={frameMaterial} position={[0, height / 2 - frameThickness / 2, 0.02]}>
        <boxGeometry args={[width, frameThickness, 0.08]} />
      </mesh>
      <mesh material={frameMaterial} position={[0, -height / 2 + frameThickness / 2, 0.02]}>
        <boxGeometry args={[width, frameThickness, 0.08]} />
      </mesh>
      <mesh material={frameMaterial} position={[-width / 2 + frameThickness / 2, 0, 0.02]}>
        <boxGeometry args={[frameThickness, height, 0.08]} />
      </mesh>
      <mesh material={frameMaterial} position={[width / 2 - frameThickness / 2, 0, 0.02]}>
        <boxGeometry args={[frameThickness, height, 0.08]} />
      </mesh>
      {/* 2x2 internal cross mullions */}
      <mesh material={frameMaterial} position={[0, 0, 0.015]}>
        <boxGeometry args={[mullionThickness, height - frameThickness, 0.05]} />
      </mesh>
      <mesh material={frameMaterial} position={[0, 0, 0.015]}>
        <boxGeometry args={[width - frameThickness, mullionThickness, 0.05]} />
      </mesh>
    </group>
  );
}

/**
 * Reconstructs the verified visible front exterior of Elite Hospital, Tirupati
 * strictly from `Screenshot 2026-12-18 100334.png`, `100806.png`, and `100732.png`.
 *
 * Side/rear elevations, rooftop equipment, unseen lobbies, people, and vehicles
 * are strictly excluded.
 */
export interface ExteriorFacadeSceneProps {
  readonly activeInteractionId?: SceneInteractionId | null;
  readonly hoveredInteractionId?: SceneInteractionId | null;
  readonly onSelectInteraction?: (id: SceneInteractionId) => void;
  readonly onHoverInteraction?: (id: SceneInteractionId | null) => void;
}

export function ExteriorFacadeScene({
  activeInteractionId = null,
  hoveredInteractionId = null,
  onSelectInteraction,
  onHoverInteraction,
}: ExteriorFacadeSceneProps = {}) {
  const isEntranceHighlighted =
    activeInteractionId === 'exterior-entrance-door' ||
    hoveredInteractionId === 'exterior-entrance-door';
  const isSignageHighlighted =
    activeInteractionId === 'exterior-main-signage' ||
    hoveredInteractionId === 'exterior-main-signage';
  const textures = useMemo(() => createExteriorProceduralTextures(), []);

  const geometries = useMemo(() => {
    const floorSpandrels: THREE.BufferGeometry[] = [];
    const floorLintels: THREE.BufferGeometry[] = [];
    const floorLeftPiers: THREE.BufferGeometry[] = [];
    const floorRightPiers: THREE.BufferGeometry[] = [];

    for (const baseY of EXTERIOR_PROPORTIONS.levels.upperFloorBaseY) {
      const winBottom = baseY + 0.4;
      const winTop = baseY + 1.88;
      const floorTop = baseY + 2.28;

      floorSpandrels.push(
        createCurvedFacadePanelGeometry({
          xMin: -CURVED_HALF_SPAN,
          xMax: CURVED_HALF_SPAN,
          yMin: baseY,
          yMax: winBottom,
          halfSpan: CURVED_HALF_SPAN,
          bulgeDepth: CURVED_BULGE,
        }),
      );
      floorLintels.push(
        createCurvedFacadePanelGeometry({
          xMin: -CURVED_HALF_SPAN,
          xMax: CURVED_HALF_SPAN,
          yMin: winTop,
          yMax: floorTop,
          halfSpan: CURVED_HALF_SPAN,
          bulgeDepth: CURVED_BULGE,
        }),
      );
      floorLeftPiers.push(
        createCurvedFacadePanelGeometry({
          xMin: -CURVED_HALF_SPAN,
          xMax: -1.62,
          yMin: winBottom,
          yMax: winTop,
          halfSpan: CURVED_HALF_SPAN,
          bulgeDepth: CURVED_BULGE,
        }),
      );
      floorRightPiers.push(
        createCurvedFacadePanelGeometry({
          xMin: 1.62,
          xMax: CURVED_HALF_SPAN,
          yMin: winBottom,
          yMax: winTop,
          halfSpan: CURVED_HALF_SPAN,
          bulgeDepth: CURVED_BULGE,
        }),
      );
    }

    const curvedGlass = createCurvedSurfaceSheetGeometry({
      halfSpan: CURVED_HALF_SPAN,
      bulgeDepth: CURVED_BULGE,
      xStart: -1.62,
      xEnd: 1.62,
      height: 1.48,
      zOffset: -0.07,
    });

    const curvedMidMullion = createCurvedSurfaceSheetGeometry({
      halfSpan: CURVED_HALF_SPAN,
      bulgeDepth: CURVED_BULGE,
      xStart: -1.62,
      xEnd: 1.62,
      height: 0.045,
      zOffset: -0.03,
    });

    const curvedTopFrame = createCurvedSurfaceSheetGeometry({
      halfSpan: CURVED_HALF_SPAN,
      bulgeDepth: CURVED_BULGE,
      xStart: -1.62,
      xEnd: 1.62,
      height: 0.06,
      zOffset: -0.02,
    });

    const parapetCenter = createCurvedFacadePanelGeometry({
      xMin: -CURVED_HALF_SPAN,
      xMax: CURVED_HALF_SPAN,
      yMin: EXTERIOR_PROPORTIONS.levels.parapetBottomY,
      yMax: EXTERIOR_PROPORTIONS.levels.parapetTopY,
      halfSpan: CURVED_HALF_SPAN,
      bulgeDepth: CURVED_BULGE,
    });

    const crossMark = createMedicalCrossMarkGeometry(0.28, 0.065);

    return {
      floorSpandrels,
      floorLintels,
      floorLeftPiers,
      floorRightPiers,
      curvedGlass,
      curvedMidMullion,
      curvedTopFrame,
      parapetCenter,
      crossMark,
    };
  }, []);

  const materials = useMemo(() => {
    const whiteCladding = new THREE.MeshStandardMaterial({
      map: textures.facadeCladdingMap,
      bumpMap: textures.facadeCladdingBump,
      bumpScale: 0.015,
      color: '#F5F4F0',
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.85,
    });

    const darkGlass = new THREE.MeshStandardMaterial({
      color: '#142026',
      roughness: 0.09,
      metalness: 0.26,
      envMapIntensity: 1.5,
    });

    const darkWindowFrame = new THREE.MeshStandardMaterial({
      color: '#252B2F',
      roughness: 0.42,
      metalness: 0.48,
    });

    const aluminumTrim = new THREE.MeshStandardMaterial({
      color: '#9DA2A6',
      roughness: 0.3,
      metalness: 0.78,
      envMapIntensity: 1.15,
    });

    const stainlessSteel = new THREE.MeshStandardMaterial({
      color: '#D5DCE0',
      roughness: 0.16,
      metalness: 0.9,
      envMapIntensity: 1.4,
    });

    const limePorchWall = new THREE.MeshStandardMaterial({
      color: '#82B92C',
      roughness: 0.82,
      metalness: 0.02,
    });

    const creamRightBay = new THREE.MeshStandardMaterial({
      color: '#EDE5D7',
      roughness: 0.74,
      metalness: 0.03,
    });

    const awningCloth = new THREE.MeshStandardMaterial({
      map: textures.awningMap,
      roughness: 0.92,
      metalness: 0.0,
    });

    const stepsTile = new THREE.MeshStandardMaterial({
      map: textures.stepsTileMap,
      roughness: 0.54,
      metalness: 0.04,
      envMapIntensity: 0.85,
    });

    const signageFascia = new THREE.MeshStandardMaterial({
      map: textures.mainSignageMap,
      bumpMap: textures.mainSignageBump,
      bumpScale: 0.035,
      roughness: 0.4,
      metalness: 0.06,
    });

    const emergencySign = new THREE.MeshStandardMaterial({
      map: textures.emergencySignMap,
      roughness: 0.42,
      metalness: 0.05,
    });

    const tealCross = new THREE.MeshStandardMaterial({
      color: '#0B6B5A',
      roughness: 0.34,
      metalness: 0.14,
    });

    const darkCoreBacking = new THREE.MeshStandardMaterial({
      color: '#20262A',
      roughness: 0.9,
      metalness: 0.05,
    });

    const parapetGrooveMat = new THREE.MeshStandardMaterial({
      color: '#DDDAD2',
      roughness: 0.72,
      metalness: 0.04,
    });

    return {
      whiteCladding,
      darkGlass,
      darkWindowFrame,
      aluminumTrim,
      stainlessSteel,
      limePorchWall,
      creamRightBay,
      awningCloth,
      stepsTile,
      signageFascia,
      emergencySign,
      tealCross,
      darkCoreBacking,
      parapetGrooveMat,
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      textures.dispose();
      geometries.floorSpandrels.forEach((g) => g.dispose());
      geometries.floorLintels.forEach((g) => g.dispose());
      geometries.floorLeftPiers.forEach((g) => g.dispose());
      geometries.floorRightPiers.forEach((g) => g.dispose());
      geometries.curvedGlass.dispose();
      geometries.curvedMidMullion.dispose();
      geometries.curvedTopFrame.dispose();
      geometries.parapetCenter.dispose();
      geometries.crossMark.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [textures, geometries, materials]);

  const mezzanineMullionX = [-4.96, -3.95, -2.95, -1.95, -0.95, 0.05, 1.05, 2.05, 3.05, 4.05, 4.96];
  const curvedVerticalMullionX = [-0.82, 0.0, 0.82];
  const flatParapetFlutesX = [-4.65, -4.15, -3.65, -3.15, -2.65, 2.65, 3.15, 3.65, 4.15, 4.65];
  const curvedParapetFlutesX = [-1.6, -1.1, -0.55, 0, 0.55, 1.1, 1.6];

  return (
    <group name="elite-hospital-front-exterior">
      {/* Ground Street Forecourt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 4.5]} receiveShadow>
        <planeGeometry args={[28, 18]} />
        <meshStandardMaterial
          map={textures.streetApronMap}
          color="#D5CFC4"
          roughness={0.92}
          metalness={0.01}
        />
      </mesh>

      {/* Neutral Urban Framing Context (Left & Right Neighbouring Massing — non-hospital context) */}
      <mesh position={[-7.2, 7.2, -1.55]} receiveShadow>
        <boxGeometry args={[4.2, 14.4, 2.1]} />
        <meshStandardMaterial color="#C8D3D8" roughness={0.88} metalness={0.02} />
      </mesh>
      <mesh position={[7.2, 6.6, -1.65]} receiveShadow>
        <boxGeometry args={[4.1, 13.2, 2.1]} />
        <meshStandardMaterial color="#C9A89C" roughness={0.88} metalness={0.02} />
      </mesh>

      {/* Opaque Structural Backing Mass (set behind -1.05 so porch recess stays clear) */}
      <mesh position={[0, 7.6, -2.25]} material={materials.darkCoreBacking}>
        <boxGeometry args={[9.95, 12.9, 2.4]} />
      </mesh>

      {/* ================================================================
          LEVEL 1 & 2: GROUND ENTRANCE PORCH, STEPS & LOWER 24H PASSAGE
         ================================================================ */}
      <group name="ground-and-lower-entrance">
        {/* Subtle porch ceiling light illuminating the lime-green entrance recess */}
        <pointLight position={[-1.4, 3.05, -0.25]} intensity={1.8} distance={7} color="#FFFDF7" />

        {/* Porch floor slab (left & center) */}
        <mesh position={[-1.95, 0.575, -0.45]} receiveShadow castShadow material={materials.stepsTile}>
          <boxGeometry args={[6.1, 1.15, 1.35]} />
        </mesh>

        {/* Porch ceiling soffit */}
        <mesh position={[-1.95, 3.35, -0.48]} receiveShadow>
          <boxGeometry args={[6.1, 0.14, 1.2]} />
          <meshStandardMaterial color="#E5E1D8" roughness={0.75} />
        </mesh>

        {/* Reddish-brown tiled entrance steps climbing from street (y=0) to porch (y=1.15) */}
        {Array.from({ length: 7 }).map((_, idx) => {
          const stepY = 0.08 + idx * 0.155;
          const stepZ = 1.65 - idx * 0.24;
          return (
            <mesh
              key={idx}
              position={[-1.65, stepY, stepZ]}
              castShadow
              receiveShadow
              material={materials.stepsTile}
            >
              <boxGeometry args={[4.35, 0.16, 0.3]} />
            </mesh>
          );
        })}

        {/* Stainless-steel handrail along the right side of the entrance steps */}
        <group position={[0.48, 0, 0]}>
          <mesh position={[0, 1.02, 0.88]} rotation={[-0.57, 0, 0]} castShadow material={materials.stainlessSteel}>
            <cylinderGeometry args={[0.026, 0.026, 2.1, 12]} />
          </mesh>
          <mesh position={[0, 0.48, 1.56]} castShadow material={materials.stainlessSteel}>
            <cylinderGeometry args={[0.02, 0.02, 0.96, 10]} />
          </mesh>
          <mesh position={[0, 1.05, 0.25]} castShadow material={materials.stainlessSteel}>
            <cylinderGeometry args={[0.02, 0.02, 0.95, 10]} />
          </mesh>
        </group>

        {/* Far-left dark grey street pier + Lime-green left porch wall */}
        <mesh position={[-4.82, 1.96, -0.15]} castShadow material={materials.darkWindowFrame}>
          <boxGeometry args={[0.36, 3.92, 0.7]} />
        </mesh>
        <mesh position={[-2.4, 2.25, -0.92]} receiveShadow material={materials.limePorchWall}>
          <boxGeometry args={[4.6, 2.25, 0.12]} />
        </mesh>
        {/* Subtle neutral notice board frame on green porch wall (no doctor portraits) */}
        <mesh position={[-2.4, 2.38, -0.84]}>
          <boxGeometry args={[1.35, 0.82, 0.04]} />
          <meshStandardMaterial color="#E9EDF0" roughness={0.65} />
        </mesh>

        {/* Main dark-framed entrance doorway slightly right of center (informational only — never opens into unseen interior) */}
        <group
          name="exterior-entrance-doorway"
          position={[0.45, 2.22, -0.78]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectInteraction?.('exterior-entrance-door');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverInteraction?.('exterior-entrance-door');
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            onHoverInteraction?.(null);
          }}
        >
          <mesh material={materials.creamRightBay} position={[0, 0, -0.06]}>
            <boxGeometry args={[1.28, 2.2, 0.08]} />
          </mesh>
          <mesh material={materials.darkWindowFrame}>
            <boxGeometry args={[0.92, 2.1, 0.1]} />
          </mesh>
          <mesh position={[0, 0, 0.06]} material={materials.darkGlass}>
            <planeGeometry args={[0.78, 1.98]} />
          </mesh>
          {isEntranceHighlighted && (
            <mesh position={[0, 0, 0.075]}>
              <boxGeometry args={[1.02, 2.16, 0.03]} />
              <meshStandardMaterial
                color="#C49A62"
                emissive="#C49A62"
                emissiveIntensity={0.45}
                transparent
                opacity={0.32}
              />
            </mesh>
          )}
        </group>

        {/* Right Ground Bay (above 24H sign): Cream facade with visible recessed dark window */}
        <mesh position={[3.04, 2.48, -0.16]} castShadow receiveShadow material={materials.creamRightBay}>
          <boxGeometry args={[3.92, 1.88, 0.45]} />
        </mesh>
        <group position={[0, 0, 0.13]}>
          <FlatFourPaneWindow
            centerX={3.04}
            centerY={2.48}
            width={2.55}
            height={1.2}
            frameMaterial={materials.darkWindowFrame}
            glassMaterial={materials.darkGlass}
          />
        </group>

        {/* Lower-right dark downward passage opening beneath the 24 Hours signboard */}
        <mesh position={[3.04, 0.42, -0.88]} material={materials.darkCoreBacking}>
          <boxGeometry args={[3.65, 1.4, 1.4]} />
        </mesh>
        <mesh position={[4.86, 0.9, 0.02]} castShadow material={materials.creamRightBay}>
          <boxGeometry args={[0.28, 1.8, 0.48]} />
        </mesh>
        <mesh position={[1.08, 0.9, 0.02]} castShadow material={materials.creamRightBay}>
          <boxGeometry args={[0.3, 1.8, 0.48]} />
        </mesh>

        {/* Lower-right red/white "24 Hours" signage panel positioned above downward opening */}
        <mesh position={[3.0, 1.12, 0.2]} castShadow material={materials.emergencySign}>
          <boxGeometry args={[3.55, 0.9, 0.08]} />
        </mesh>
      </group>

      {/* ================================================================
          STRIPED AWNING + MAIN SIGNAGE FASCIA + 3D CROSS MARK
         ================================================================ */}
      <group name="signage-and-awning">
        {/* Sloped striped canopy */}
        <mesh
          position={[0, 3.64, 0.58]}
          rotation={[0.38, 0, 0]}
          castShadow
          receiveShadow
          material={materials.awningCloth}
        >
          <boxGeometry args={[9.9, 0.08, 1.12]} />
        </mesh>
        {/* Front awning valance */}
        <mesh position={[0, 3.36, 1.12]} castShadow material={materials.awningCloth}>
          <boxGeometry args={[9.9, 0.22, 0.05]} />
        </mesh>

        {/* Main White Signage Fascia Board */}
        <group
          name="exterior-main-fascia"
          onClick={(e) => {
            e.stopPropagation();
            onSelectInteraction?.('exterior-main-signage');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverInteraction?.('exterior-main-signage');
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            onHoverInteraction?.(null);
          }}
        >
          <mesh position={[0, 4.53, 0.14]} castShadow receiveShadow>
            <boxGeometry args={[10.0, 1.17, 0.24]} />
            <meshStandardMaterial color="#F5F3EE" roughness={0.5} />
          </mesh>
          <mesh position={[0, 4.53, 0.265]} material={materials.signageFascia}>
            <planeGeometry args={[9.96, 1.14]} />
          </mesh>
          {isSignageHighlighted && (
            <mesh position={[0, 4.53, 0.28]}>
              <planeGeometry args={[10.06, 1.24]} />
              <meshStandardMaterial
                color="#C49A62"
                emissive="#C49A62"
                emissiveIntensity={0.4}
                transparent
                opacity={0.22}
              />
            </mesh>
          )}
        </group>

        {/* Teal/dark-green extruded 3D curved 4-arm cross emblem on left */}
        <mesh
          geometry={geometries.crossMark}
          material={materials.tealCross}
          position={[-3.92, 4.56, 0.31]}
          castShadow
        />
      </group>

      {/* ================================================================
          MEZZANINE GLAZED BAND (Above Main Signage)
         ================================================================ */}
      <group name="mezzanine-glazing">
        <mesh position={[0, 5.86, -0.08]} material={materials.darkGlass}>
          <boxGeometry args={[9.96, 1.38, 0.12]} />
        </mesh>
        {/* Horizontal sill & header trims */}
        <mesh position={[0, 5.18, 0.03]} material={materials.aluminumTrim}>
          <boxGeometry args={[10.0, 0.06, 0.16]} />
        </mesh>
        <mesh position={[0, 6.56, 0.03]} material={materials.aluminumTrim}>
          <boxGeometry args={[10.0, 0.08, 0.18]} />
        </mesh>
        {/* Vertical glazed bay mullions */}
        {mezzanineMullionX.map((mx) => (
          <mesh key={mx} position={[mx, 5.87, 0.02]} material={materials.darkWindowFrame}>
            <boxGeometry args={[0.045, 1.34, 0.08]} />
          </mesh>
        ))}
        {/* Two top-hinged awning vents propped open outward on the left */}
        {[-4.45, -3.45].map((vx) => (
          <mesh
            key={vx}
            position={[vx, 6.08, 0.16]}
            rotation={[-0.36, 0, 0]}
            castShadow
            material={materials.darkGlass}
          >
            <boxGeometry args={[0.88, 0.72, 0.03]} />
          </mesh>
        ))}
      </group>

      {/* ================================================================
          UPPER 3 WHITE FLOORS (Flat Left/Right Bays + Curved Central Bay)
         ================================================================ */}
      <group name="upper-three-floors">
        {EXTERIOR_PROPORTIONS.levels.upperFloorBaseY.map((baseY, floorIdx) => {
          const floorTop = baseY + 2.28;
          const winBottom = baseY + 0.4;
          const winTop = baseY + 1.88;
          const winCenterY = (winBottom + winTop) / 2;

          return (
            <group key={baseY} name={`upper-floor-${floorIdx + 1}`}>
              {/* Left Flat Bay (-5.0 to -2.15) cladding around recessed 2x2 window */}
              <mesh position={[-3.575, baseY + 0.2, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[2.85, 0.4, 0.36]} />
              </mesh>
              <mesh position={[-3.575, floorTop - 0.2, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[2.85, 0.4, 0.36]} />
              </mesh>
              <mesh position={[-4.72, winCenterY, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[0.56, 1.48, 0.36]} />
              </mesh>
              <mesh position={[-2.43, winCenterY, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[0.56, 1.48, 0.36]} />
              </mesh>
              <FlatFourPaneWindow
                centerX={EXTERIOR_PROPORTIONS.leftBay.centerX}
                centerY={winCenterY}
                width={EXTERIOR_PROPORTIONS.leftBay.windowWidth}
                height={EXTERIOR_PROPORTIONS.leftBay.windowHeight}
                frameMaterial={materials.darkWindowFrame}
                glassMaterial={materials.darkGlass}
              />

              {/* Central Outward-Curved Bay (-2.15 to +2.15) */}
              <mesh geometry={geometries.floorSpandrels[floorIdx]} material={materials.whiteCladding} castShadow receiveShadow />
              <mesh geometry={geometries.floorLintels[floorIdx]} material={materials.whiteCladding} castShadow receiveShadow />
              <mesh geometry={geometries.floorLeftPiers[floorIdx]} material={materials.whiteCladding} castShadow receiveShadow />
              <mesh geometry={geometries.floorRightPiers[floorIdx]} material={materials.whiteCladding} castShadow receiveShadow />

              {/* Curved Multi-Pane Window in Central Bay */}
              <group position={[0, winCenterY, 0]}>
                <mesh geometry={geometries.curvedGlass} material={materials.darkGlass} />
                <mesh geometry={geometries.curvedMidMullion} material={materials.darkWindowFrame} />
                <mesh geometry={geometries.curvedTopFrame} material={materials.darkWindowFrame} position={[0, 0.72, 0]} />
                <mesh geometry={geometries.curvedTopFrame} material={materials.darkWindowFrame} position={[0, -0.72, 0]} />
                {curvedVerticalMullionX.map((mx) => (
                  <mesh
                    key={mx}
                    position={[mx, 0, evaluateCurvedBayZ(mx, CURVED_HALF_SPAN, CURVED_BULGE) - 0.03]}
                    material={materials.darkWindowFrame}
                  >
                    <boxGeometry args={[0.045, 1.48, 0.06]} />
                  </mesh>
                ))}
              </group>

              {/* Right Flat Bay (+2.15 to +5.0) cladding around recessed 2x2 window */}
              <mesh position={[3.575, baseY + 0.2, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[2.85, 0.4, 0.36]} />
              </mesh>
              <mesh position={[3.575, floorTop - 0.2, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[2.85, 0.4, 0.36]} />
              </mesh>
              <mesh position={[2.43, winCenterY, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[0.56, 1.48, 0.36]} />
              </mesh>
              <mesh position={[4.72, winCenterY, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
                <boxGeometry args={[0.56, 1.48, 0.36]} />
              </mesh>
              <FlatFourPaneWindow
                centerX={EXTERIOR_PROPORTIONS.rightBay.centerX}
                centerY={winCenterY}
                width={EXTERIOR_PROPORTIONS.rightBay.windowWidth}
                height={EXTERIOR_PROPORTIONS.rightBay.windowHeight}
                frameMaterial={materials.darkWindowFrame}
                glassMaterial={materials.darkGlass}
              />
            </group>
          );
        })}

        {/* ================================================================
            ROOF PARAPET EDGE WITH SUBTLE VERTICAL RECESSED GROOVES
           ================================================================ */}
        <group name="roof-parapet">
          <mesh position={[-3.575, 13.77, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
            <boxGeometry args={[2.85, 0.62, 0.38]} />
          </mesh>
          <mesh geometry={geometries.parapetCenter} material={materials.whiteCladding} castShadow receiveShadow />
          <mesh position={[3.575, 13.77, -0.17]} material={materials.whiteCladding} castShadow receiveShadow>
            <boxGeometry args={[2.85, 0.62, 0.38]} />
          </mesh>

          {flatParapetFlutesX.map((fx) => (
            <mesh key={fx} position={[fx, 13.8, 0.025]} material={materials.parapetGrooveMat}>
              <boxGeometry args={[0.045, 0.42, 0.02]} />
            </mesh>
          ))}
          {curvedParapetFlutesX.map((fx) => (
            <mesh
              key={fx}
              position={[fx, 13.8, evaluateCurvedBayZ(fx, CURVED_HALF_SPAN, CURVED_BULGE) + 0.01]}
              material={materials.parapetGrooveMat}
            >
              <boxGeometry args={[0.045, 0.42, 0.02]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
