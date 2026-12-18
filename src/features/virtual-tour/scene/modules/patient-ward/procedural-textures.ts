import * as THREE from 'three';
import {
  applyDeterministicSurfaceGrain,
  createSoftContactShadowTexture,
} from '../../materials/procedural-helpers';

export interface PatientWardTextures {
  readonly floorTileMap: THREE.CanvasTexture;
  readonly floorTileRoughness: THREE.CanvasTexture;
  readonly ceilingGridMap: THREE.CanvasTexture;
  readonly windowBlindsBarsMap: THREE.CanvasTexture;
  readonly stripedSheetMap: THREE.CanvasTexture;
  readonly woodenCabinetMap: THREE.CanvasTexture;
  readonly lightWoodDoorMap: THREE.CanvasTexture;
  readonly anatomyChartMap: THREE.CanvasTexture;
  readonly neutralBoardMap: THREE.CanvasTexture;
  readonly monitorScreenMap: THREE.CanvasTexture;
  readonly contactShadowMap: THREE.CanvasTexture;
  readonly dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for patient-ward textures.');
  }
  return [canvas, ctx];
}

function createFloorTileTextures(): {
  map: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#D8D2C6';
  ctx.fillRect(0, 0, S, S);
  applyDeterministicSurfaceGrain(ctx, S, S, 0.025, 4);

  // Subtle vitrified floor tile variation
  ctx.fillStyle = 'rgba(182, 174, 160, 0.14)';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillRect(256, 256, 256, 256);

  rCtx.fillStyle = '#626262';
  rCtx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#BAB2A4';
  ctx.lineWidth = 4;
  rCtx.strokeStyle = '#9E9E9E';
  rCtx.lineWidth = 4;
  for (const p of [0, 256]) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, S);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(S, p);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 9);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(5, 9);

  return { map, roughness };
}

function createCeilingGridTexture(): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);

  ctx.fillStyle = '#EFEFEA';
  ctx.fillRect(0, 0, S, S);

  // 4x4 acoustic drop ceiling T-bar grid
  ctx.strokeStyle = '#C9CAC4';
  ctx.lineWidth = 5;
  for (let i = 0; i <= 4; i++) {
    const pos = i * 128;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(S, pos);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowBlindsBarsTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  // Bright overcast exterior daylight diffused behind blinds (zero fabricated exterior objects)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#EDF3F7');
  g.addColorStop(1, '#DCE5EB');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Faint horizontal Venetian blind slats
  ctx.fillStyle = 'rgba(180, 190, 198, 0.34)';
  for (let y = 12; y < H; y += 14) {
    ctx.fillRect(0, y, W, 3);
  }

  // Horizontal sliding window frames and vertical security grille bars seen on left wall
  ctx.fillStyle = '#B8BEC4';
  for (let x = 44; x < W - 20; x += 54) {
    ctx.fillRect(x, 8, 5, H - 16);
  }

  // Aluminum sliding window outer perimeter & center meeting stiles
  ctx.strokeStyle = '#6D7379';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  ctx.fillStyle = '#757B82';
  ctx.fillRect(W / 2 - 7, 6, 14, H - 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStripedSheetTexture(): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);

  // Crisp hospital yellow-ochre and warm white striped cotton sheet observed on beds
  ctx.fillStyle = '#F5F2E8';
  ctx.fillRect(0, 0, S, S);

  ctx.fillStyle = '#CFA54E';
  for (let y = 0; y < S; y += 28) {
    ctx.fillRect(0, y, S, 11);
  }
  ctx.fillStyle = 'rgba(218, 182, 102, 0.45)';
  for (let y = 14; y < S; y += 28) {
    ctx.fillRect(0, y, S, 4);
  }
  applyDeterministicSurfaceGrain(ctx, S, S, 0.02, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  ctx.fillStyle = grainHex;
  for (let x = 0; x < S; x += 6) {
    const h = 0.08 + ((x * 13) % 7) * 0.02;
    ctx.globalAlpha = h;
    ctx.fillRect(x, 0, 2, S);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAnatomyChartTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 320;
  const [canvas, ctx] = makeCanvas(W, H);

  // Neutral clinical reference wall poster (unreadable schematic blocks only — zero PHI)
  ctx.fillStyle = '#F6F7F9';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#C2C9D2';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  // Header blue band
  ctx.fillStyle = '#3E71A8';
  ctx.fillRect(14, 14, W - 28, 22);

  // Four subtle neutral circular/anatomical diagram boxes (no readable labels or text)
  const boxes: ReadonlyArray<[number, number]> = [
    [22, 54],
    [136, 54],
    [22, 178],
    [136, 178],
  ];
  for (const [bx, by] of boxes) {
    ctx.fillStyle = '#E8EEF5';
    ctx.fillRect(bx, by, 98, 108);
    ctx.fillStyle = '#8FA9C4';
    ctx.beginPath();
    ctx.arc(bx + 49, by + 44, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C4CDD7';
    ctx.fillRect(bx + 14, by + 80, 70, 6);
    ctx.fillRect(bx + 20, by + 92, 58, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeutralBoardTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 192;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#F4F5F6';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#AEB5BC';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Unreadable horizontal guideline marks (strictly zero patient names or records)
  ctx.fillStyle = '#D5DBE2';
  for (let r = 0; r < 5; r++) {
    ctx.fillRect(22, 26 + r * 30, 212 - (r % 2) * 36, 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonitorScreenTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 192;
  const [canvas, ctx] = makeCanvas(W, H);

  // Dark clinical display panel showing ONLY abstract waveform lines (zero PHI or vitals)
  ctx.fillStyle = '#0D1820';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#1D3340';
  ctx.lineWidth = 1;
  for (let y = 32; y < H; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Green & cyan abstract periodic wave traces (unlabelled hardware display)
  const traces: ReadonlyArray<[number, string]> = [
    [48, '#3CE07A'],
    [98, '#38C8E8'],
    [144, '#E8C547'],
  ];
  for (const [baseY, color] of traces) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 12; x < W - 12; x += 8) {
      const spike = x % 48 === 20 ? -16 : x % 48 === 28 ? 8 : Math.sin(x * 0.14) * 4;
      if (x === 12) ctx.moveTo(x, baseY + spike);
      else ctx.lineTo(x, baseY + spike);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPatientWardTextures(): PatientWardTextures {
  const floor = createFloorTileTextures();
  const ceilingGridMap = createCeilingGridTexture();
  const windowBlindsBarsMap = createWindowBlindsBarsTexture();
  const stripedSheetMap = createStripedSheetTexture();
  const woodenCabinetMap = createWoodTexture('#5D4433', '#3E2B1E');
  const lightWoodDoorMap = createWoodTexture('#A5774F', '#845935');
  const anatomyChartMap = createAnatomyChartTexture();
  const neutralBoardMap = createNeutralBoardTexture();
  const monitorScreenMap = createMonitorScreenTexture();
  const contactShadowMap = createSoftContactShadowTexture();

  return {
    floorTileMap: floor.map,
    floorTileRoughness: floor.roughness,
    ceilingGridMap,
    windowBlindsBarsMap,
    stripedSheetMap,
    woodenCabinetMap,
    lightWoodDoorMap,
    anatomyChartMap,
    neutralBoardMap,
    monitorScreenMap,
    contactShadowMap,
    dispose: () => {
      floor.map.dispose();
      floor.roughness.dispose();
      ceilingGridMap.dispose();
      windowBlindsBarsMap.dispose();
      stripedSheetMap.dispose();
      woodenCabinetMap.dispose();
      lightWoodDoorMap.dispose();
      anatomyChartMap.dispose();
      neutralBoardMap.dispose();
      monitorScreenMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
