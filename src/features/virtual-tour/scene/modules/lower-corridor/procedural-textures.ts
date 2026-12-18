import * as THREE from 'three';
import {
  applyDeterministicSurfaceGrain,
  createSoftContactShadowTexture,
} from '../../materials/procedural-helpers';

export interface LowerCorridorTextures {
  readonly terracottaFloorMap: THREE.CanvasTexture;
  readonly terracottaFloorRoughness: THREE.CanvasTexture;
  readonly foregroundRampMap: THREE.CanvasTexture;
  readonly beigeWallTileMap: THREE.CanvasTexture;
  readonly overheadSignMap: THREE.CanvasTexture;
  readonly wallPlacardMap: THREE.CanvasTexture;
  readonly counterWindowMap: THREE.CanvasTexture;
  readonly whiteSpandrelMap: THREE.CanvasTexture;
  readonly contactShadowMap: THREE.CanvasTexture;
  readonly dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for lower-corridor textures.');
  }
  return [canvas, ctx];
}

function createTerracottaFloorTextures(): {
  map: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const S = 512;
  const [cMap, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);

  // Warm brownish-terracotta hospital floor tile base observed in 100412.png
  ctx.fillStyle = '#9A6554';
  ctx.fillRect(0, 0, S, S);
  applyDeterministicSurfaceGrain(ctx, S, S, 0.032, 4);

  const mottles: ReadonlyArray<[number, number, number, string]> = [
    [120, 140, 140, 'rgba(132, 82, 68, 0.28)'],
    [370, 360, 150, 'rgba(170, 118, 100, 0.22)'],
    [390, 110, 120, 'rgba(122, 78, 66, 0.25)'],
  ];
  for (const [x, y, rad, col] of mottles) {
    const g = ctx.createRadialGradient(x, y, 8, x, y, rad);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(154, 101, 84, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  rCtx.fillStyle = '#6A6A6A';
  rCtx.fillRect(0, 0, S, S);

  // 2x2 tile grout grid
  ctx.strokeStyle = '#734B3E';
  ctx.lineWidth = 4;
  rCtx.strokeStyle = '#8E8E8E';
  rCtx.lineWidth = 4;
  for (const pos of [0, 256]) {
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(S, pos);
    ctx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, S);
    rCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(0, pos);
    rCtx.lineTo(S, pos);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 10);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(3, 10);

  return { map, roughness };
}

function createForegroundRampTexture(): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  // Anti-skid ribbed terracotta threshold tiles visible at bottom of 100412.png
  ctx.fillStyle = '#8D5B4B';
  ctx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(65, 38, 30, 0.34)' : 'rgba(175, 122, 105, 0.16)';
    ctx.fillRect(0, y, S, 5);
  }
  ctx.strokeStyle = '#6A4236';
  ctx.lineWidth = 4;
  for (let x = 0; x <= S; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, S);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeigeWallTileTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  // Warm beige/tan rectangular glazed wall tiles visible along right corridor wall
  ctx.fillStyle = '#D5BEAA';
  ctx.fillRect(0, 0, W, H);

  const rows = 8;
  const rowH = H / rows;
  for (let r = 0; r < rows; r++) {
    const shade = r % 2 === 0 ? 'rgba(255, 248, 240, 0.12)' : 'rgba(145, 118, 98, 0.08)';
    ctx.fillStyle = shade;
    ctx.fillRect(0, r * rowH, W, rowH);
  }

  ctx.strokeStyle = '#B89E89';
  ctx.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(W, r * rowH);
    ctx.stroke();
  }
  for (let c = 0; c <= 2; c++) {
    ctx.beginPath();
    ctx.moveTo(c * 256, 0);
    ctx.lineTo(c * 256, H);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createOverheadSignTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 320;
  const [canvas, ctx] = makeCanvas(W, H);

  // Left half: bold crimson-red panel
  ctx.fillStyle = '#AE1D22';
  ctx.fillRect(0, 0, 565, H);

  // Right half: clean light grey-white panel
  ctx.fillStyle = '#D7DDE1';
  ctx.fillRect(565, 0, W - 565, H);

  // Subtle vertical seam between red & light panel
  ctx.fillStyle = '#8F161B';
  ctx.fillRect(562, 0, 4, H);

  // Vertical white downward arrow on far left of red panel
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(92, 34, 24, 178);
  ctx.beginPath();
  ctx.moveTo(70, 206);
  ctx.lineTo(138, 206);
  ctx.lineTo(104, 286);
  ctx.closePath();
  ctx.fill();

  // Yellow curved dial arc behind "24/7"
  ctx.strokeStyle = '#D7DC28';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(348, 138, 102, -Math.PI * 0.92, Math.PI * 0.16);
  ctx.stroke();

  // Small radial tick marks around clock arc
  for (let a = -155; a <= 18; a += 25) {
    const rad = (a * Math.PI) / 180;
    const x1 = 348 + Math.cos(rad) * 86;
    const y1 = 138 + Math.sin(rad) * 86;
    const x2 = 348 + Math.cos(rad) * 99;
    const y2 = 138 + Math.sin(rad) * 99;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // "24" (white italic) + "7" (yellow italic)
  ctx.font = 'italic 900 112px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('24', 185, 190);
  ctx.fillStyle = '#F2CF2A';
  ctx.fillText('7', 332, 190);

  // "SERVICE" beneath 24/7
  ctx.font = 'italic 800 44px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#EAECEF';
  ctx.fillText('SERVICE', 194, 260);

  // Right panel headings (faithful to overhead board in 100412.png)
  ctx.fillStyle = '#B41F27';
  ctx.font = '900 33px Arial, Helvetica, sans-serif';
  ctx.fillText('ALL EMERGENCY', 592, 62);
  ctx.fillText('ICU', 592, 104);

  ctx.fillStyle = '#1E252B';
  ctx.font = '800 28px Arial, Helvetica, sans-serif';
  ctx.fillText('ACCIDENT CARE', 592, 146);
  ctx.fillText('PHARMACY', 592, 184);
  ctx.fillText('DIALYSIS', 592, 222);

  ctx.font = '800 29px Arial, Helvetica, sans-serif';
  ctx.fillText('LAB', 592, 262);
  ctx.font = '600 16px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#363E45';
  ctx.fillText('(Biochem, Microbiology, Pathology)', 655, 260);

  // Stylized neutral nurse circular emblem on far right
  const cx = 928;
  const cy = 172;
  ctx.fillStyle = '#2563A6';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  // Simplified white non-identifying icon silhouette (cap + shoulders)
  ctx.fillStyle = '#F5F7FA';
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy + 28, 22, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cx - 11, cy - 26, 22, 8);
  ctx.fillStyle = '#C92027';
  ctx.fillRect(cx - 2, cy - 25, 4, 6);
  ctx.fillRect(cx - 4, cy - 23, 8, 2);

  // Perimeter border highlight
  ctx.strokeStyle = '#AEB7BE';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWallPlacardTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 192;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#9BA4AE';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Abstract safety/hospital notice header bar & neutral muted lines
  ctx.fillStyle = '#B8292F';
  ctx.fillRect(18, 18, W - 36, 20);
  ctx.fillStyle = '#C4CBD3';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(22, 52 + i * 20, i % 2 === 0 ? W - 48 : W - 78, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCounterWindowTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  // Opaque dark reflective tinted glass backing — preserves window presence without inventing rooms
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#1C2830');
  grad.addColorStop(0.55, '#2B3B45');
  grad.addColorStop(1, '#182229');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle frosted diagonal sheen
  ctx.fillStyle = 'rgba(220, 234, 242, 0.1)';
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(155, 0);
  ctx.lineTo(80, H);
  ctx.lineTo(-20, H);
  ctx.closePath();
  ctx.fill();

  // Aluminum outer frame and central sliding window stiles
  ctx.strokeStyle = '#707880';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  ctx.fillStyle = '#858E96';
  ctx.fillRect(W / 2 - 7, 10, 14, H - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWhiteSpandrelTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#DCE2E8';
  ctx.fillRect(0, 0, W, H);

  // Square ACP cladding panel grooves visible above the 24/7 board
  ctx.strokeStyle = '#A9B2BC';
  ctx.lineWidth = 4;
  for (let x = 0; x <= W; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLowerCorridorTextures(): LowerCorridorTextures {
  const floor = createTerracottaFloorTextures();
  const foregroundRampMap = createForegroundRampTexture();
  const beigeWallTileMap = createBeigeWallTileTexture();
  const overheadSignMap = createOverheadSignTexture();
  const wallPlacardMap = createWallPlacardTexture();
  const counterWindowMap = createCounterWindowTexture();
  const whiteSpandrelMap = createWhiteSpandrelTexture();
  const contactShadowMap = createSoftContactShadowTexture();

  return {
    terracottaFloorMap: floor.map,
    terracottaFloorRoughness: floor.roughness,
    foregroundRampMap,
    beigeWallTileMap,
    overheadSignMap,
    wallPlacardMap,
    counterWindowMap,
    whiteSpandrelMap,
    contactShadowMap,
    dispose: () => {
      floor.map.dispose();
      floor.roughness.dispose();
      foregroundRampMap.dispose();
      beigeWallTileMap.dispose();
      overheadSignMap.dispose();
      wallPlacardMap.dispose();
      counterWindowMap.dispose();
      whiteSpandrelMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
