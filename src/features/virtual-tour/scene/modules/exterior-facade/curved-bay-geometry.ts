import * as THREE from 'three';

/**
 * Evaluates the outward Z bulge of the curved central facade bay for `x` in `[-halfSpan, +halfSpan]`.
 */
export function evaluateCurvedBayZ(x: number, halfSpan: number, bulgeDepth: number): number {
  const norm = Math.max(-1, Math.min(1, x / halfSpan));
  // Smooth circular-like cosine arc peaking at x = 0 and meeting flat bays flush at +/- halfSpan
  return bulgeDepth * Math.cos((norm * Math.PI) / 2);
}

/**
 * Creates a solid extruded curved panel strip spanning `[xMin, xMax]` and `[yMin, yMax]`
 * from `zBack` out to the curved front surface `evaluateCurvedBayZ(...) + zOffset`.
 */
export function createCurvedFacadePanelGeometry(options: {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  halfSpan: number;
  bulgeDepth: number;
  zOffset?: number;
  zBack?: number;
  segments?: number;
}): THREE.BufferGeometry {
  const {
    xMin,
    xMax,
    yMin,
    yMax,
    halfSpan,
    bulgeDepth,
    zOffset = 0,
    zBack = -0.35,
    segments = 24,
  } = options;

  const shapePoints: THREE.Vector2[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = xMin + (xMax - xMin) * t;
    const z = evaluateCurvedBayZ(x, halfSpan, bulgeDepth) + zOffset;
    shapePoints.push(new THREE.Vector2(x, z));
  }
  shapePoints.push(new THREE.Vector2(xMax, zBack));
  shapePoints.push(new THREE.Vector2(xMin, zBack));

  const shape = new THREE.Shape(shapePoints);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: yMax - yMin,
    bevelEnabled: false,
    curveSegments: segments,
  });
  // Rotate so shape's 2D Y maps to +Z and extrusion depth maps to +Y
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, yMin, 0);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a thin curved cylindrical surface sheet (e.g., curved window glass or curved transom strip)
 * following the central bay curve cleanly.
 */
export function createCurvedSurfaceSheetGeometry(options: {
  halfSpan: number;
  bulgeDepth: number;
  xStart: number;
  xEnd: number;
  height: number;
  zOffset: number;
  segments?: number;
}): THREE.BufferGeometry {
  const {
    halfSpan,
    bulgeDepth,
    xStart,
    xEnd,
    height,
    zOffset,
    segments = 24,
  } = options;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfH = height / 2;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = xStart + (xEnd - xStart) * t;
    const z = evaluateCurvedBayZ(x, halfSpan, bulgeDepth) + zOffset;
    positions.push(x, -halfH, z);
    positions.push(x, halfH, z);
    uvs.push(t, 0, t, 1);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates the stylized teal 4-arm curved medical cross emblem matching
 * `Screenshot 2026-12-18 100732.png` and `public/brand/elite-hospital-mark.svg`.
 */
export function createMedicalCrossMarkGeometry(scale = 0.24, depth = 0.06): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Tilted/curved cross silhouette centered at (0, 0)
  s.moveTo(-0.32 * scale, 1.0 * scale);
  s.quadraticCurveTo(-0.15 * scale, 0.35 * scale, 0.28 * scale, 0.96 * scale);
  s.lineTo(0.45 * scale, 0.72 * scale);
  s.quadraticCurveTo(0.26 * scale, 0.22 * scale, 0.96 * scale, 0.32 * scale);
  s.lineTo(1.0 * scale, -0.28 * scale);
  s.quadraticCurveTo(0.35 * scale, -0.15 * scale, 0.42 * scale, -0.96 * scale);
  s.lineTo(-0.18 * scale, -1.0 * scale);
  s.quadraticCurveTo(-0.12 * scale, -0.35 * scale, -0.96 * scale, -0.32 * scale);
  s.lineTo(-1.0 * scale, 0.28 * scale);
  s.quadraticCurveTo(-0.38 * scale, 0.16 * scale, -0.46 * scale, 0.92 * scale);
  s.closePath();

  const geom = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geom.center();
  return geom;
}
