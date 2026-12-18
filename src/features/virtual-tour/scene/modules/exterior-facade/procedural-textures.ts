import * as THREE from 'three';
import { applyDeterministicSurfaceGrain } from '../../materials/procedural-helpers';

export interface ExteriorProceduralTextures {
  readonly facadeCladdingMap: THREE.CanvasTexture;
  readonly facadeCladdingBump: THREE.CanvasTexture;
  readonly mainSignageMap: THREE.CanvasTexture;
  readonly mainSignageBump: THREE.CanvasTexture;
  readonly emergencySignMap: THREE.CanvasTexture;
  readonly awningMap: THREE.CanvasTexture;
  readonly stepsTileMap: THREE.CanvasTexture;
  readonly streetApronMap: THREE.CanvasTexture;
  readonly dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for procedural texture.');
  }
  return [canvas, ctx];
}

function createFacadeTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [cMap, ctxMap] = makeCanvas(512, 512);
  ctxMap.fillStyle = '#F3F2EE';
  ctxMap.fillRect(0, 0, 512, 512);
  applyDeterministicSurfaceGrain(ctxMap, 512, 512, 0.022, 4);

  const [cBump, ctxBump] = makeCanvas(512, 512);
  ctxBump.fillStyle = '#E6E6E6';
  ctxBump.fillRect(0, 0, 512, 512);

  // Vertical panel seams matching white ACP cladding seen in 100334.png & 100806.png
  const panelCount = 8;
  const stepX = 512 / panelCount;
  for (let i = 0; i < panelCount; i++) {
    const x = i * stepX;
    ctxMap.fillStyle = '#DFDDD7';
    ctxMap.fillRect(x, 0, 4, 512);
    ctxMap.fillStyle = '#FAFAFA';
    ctxMap.fillRect(x + 4, 0, 2, 512);

    ctxBump.fillStyle = '#505050';
    ctxBump.fillRect(x, 0, 4, 512);
  }

  // Subtle horizontal floor joint lines
  for (const y of [0, 256]) {
    ctxMap.fillStyle = '#DCDBD5';
    ctxMap.fillRect(0, y, 512, 3);
    ctxBump.fillStyle = '#686868';
    ctxBump.fillRect(0, y, 512, 3);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 3);

  return { map, bump };
}

function createMainSignageTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const W = 2048;
  const H = 280;
  const [cMap, ctx] = makeCanvas(W, H);
  const [cBump, bCtx] = makeCanvas(W, H);

  // White fascia panel background
  ctx.fillStyle = '#F6F4EF';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#DDD7CA';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, W, H);

  // Raised orange/amber "Elite Hospital" lettering centered right of the 3D cross mark
  // Note: HTML5 canvas 2D font parser does not resolve CSS custom properties like var(--font-manrope)
  const titleFont = '800 132px "Segoe UI", Arial, system-ui, sans-serif';
  ctx.font = titleFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleX = W * 0.56;
  const titleY = H * 0.42;

  // Soft 3D drop bevel shadow
  ctx.fillStyle = 'rgba(120, 48, 10, 0.45)';
  ctx.fillText('Elite Hospital', titleX + 6, titleY + 8);
  // Warm amber-orange face matching 100732.png & 100334.png
  ctx.fillStyle = '#EB7C2A';
  ctx.fillText('Elite Hospital', titleX, titleY);

  // Matching relief height on bump map
  bCtx.font = titleFont;
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillStyle = '#FFFFFF';
  bCtx.fillText('Elite Hospital', titleX, titleY);

  // Italic dark tagline beneath
  ctx.font = 'italic 700 40px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#18373C';
  ctx.fillText('Caring Hands... Curing Hearts', W * 0.56, H * 0.78);

  // Small address text on far right of fascia matching 100732.png / 100334.png
  ctx.font = '600 20px "Segoe UI", Arial, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#2B3A3E';
  ctx.fillText("10-14-576/6, Reddy & Reddy's Colony, Tirupati", W - 32, H * 0.85);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bump = new THREE.CanvasTexture(cBump);
  bump.anisotropy = 4;

  return { map, bump };
}

function createEmergencySignTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 360;
  const [c, ctx] = makeCanvas(W, H);

  // Left red block with downward arrow and "24 Hours"
  ctx.fillStyle = '#B82520';
  ctx.fillRect(0, 0, W * 0.43, H);

  // Right white list block
  ctx.fillStyle = '#F7F4EE';
  ctx.fillRect(W * 0.43, 0, W * 0.57, H);

  ctx.strokeStyle = '#D7CFC2';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // White downward arrow on far left
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(46, 56, 26, 175);
  ctx.beginPath();
  ctx.moveTo(22, 224);
  ctx.lineTo(96, 224);
  ctx.lineTo(59, 294);
  ctx.closePath();
  ctx.fill();

  // "24 Hours" typography
  ctx.font = '800 185px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('24', 112, H * 0.47);
  ctx.font = '700 38px system-ui, sans-serif';
  ctx.fillText('Hours', 298, H * 0.67);

  // Listed text exactly matching exterior sign in 100334.png & 100732.png
  ctx.fillStyle = '#182428';
  ctx.font = '800 38px system-ui, sans-serif';
  const lines = [
    '- EMERGENCY ICU',
    '- ACCIDENT CARE',
    '- Pharmacy',
    '- Dialysis',
    '- Lab',
  ];
  lines.forEach((line, idx) => {
    ctx.fillText(line, W * 0.465, 62 + idx * 60);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAwningTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const stripes = 16;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#CE8A43' : '#F6F2EA';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  // Subtle woven outdoor awning fabric rib texture
  ctx.fillStyle = 'rgba(42, 26, 12, 0.065)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }
  // Valance bottom edge seam shadow
  ctx.fillStyle = 'rgba(30, 20, 10, 0.14)';
  ctx.fillRect(0, 242, 512, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStepsTileTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#6E322C';
  ctx.fillRect(0, 0, 512, 512);
  applyDeterministicSurfaceGrain(ctx, 512, 512, 0.045, 4);
  ctx.strokeStyle = '#53211C';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStreetApronTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#C9C4BA';
  ctx.fillRect(0, 0, 512, 512);
  applyDeterministicSurfaceGrain(ctx, 512, 512, 0.05, 4);
  // Subtle paving stone grid
  ctx.strokeStyle = 'rgba(80, 78, 72, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createExteriorProceduralTextures(): ExteriorProceduralTextures {
  const facade = createFacadeTextures();
  const mainSignage = createMainSignageTextures();
  const emergencySignMap = createEmergencySignTexture();
  const awningMap = createAwningTexture();
  const stepsTileMap = createStepsTileTexture();
  const streetApronMap = createStreetApronTexture();

  return {
    facadeCladdingMap: facade.map,
    facadeCladdingBump: facade.bump,
    mainSignageMap: mainSignage.map,
    mainSignageBump: mainSignage.bump,
    emergencySignMap,
    awningMap,
    stepsTileMap,
    streetApronMap,
    dispose: () => {
      facade.map.dispose();
      facade.bump.dispose();
      mainSignage.map.dispose();
      mainSignage.bump.dispose();
      emergencySignMap.dispose();
      awningMap.dispose();
      stepsTileMap.dispose();
      streetApronMap.dispose();
    },
  };
}
