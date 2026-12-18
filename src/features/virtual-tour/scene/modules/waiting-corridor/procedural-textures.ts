import * as THREE from 'three';
import {
  applyDeterministicSurfaceGrain,
  createSoftContactShadowTexture,
} from '../../materials/procedural-helpers';

export interface WaitingCorridorTextures {
  readonly floorTileMap: THREE.CanvasTexture;
  readonly floorTileRoughness: THREE.CanvasTexture;
  readonly floorTileBump: THREE.CanvasTexture;
  readonly contactShadowMap: THREE.CanvasTexture;
  readonly latticeTransomMap: THREE.CanvasTexture;
  readonly mysteryPosterMap: THREE.CanvasTexture;
  readonly slideDoorArtMap: THREE.CanvasTexture;
  readonly slideDoorDecalMap: THREE.CanvasTexture;
  readonly fourPrintGalleryMap: THREE.CanvasTexture;
  readonly skinTypeChartMap: THREE.CanvasTexture;
  readonly frostedPanelMap: THREE.CanvasTexture;
  readonly endMuralMap: THREE.CanvasTexture;
  readonly certificateMap: THREE.CanvasTexture;
  readonly dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for corridor textures.');
  }
  return [canvas, ctx];
}

function createFloorTileTextures(): {
  map: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const S = 512;
  const [cMap, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cBump, bCtx] = makeCanvas(S, S);

  // Warm glossy dark-brown / tan marble-ceramic base
  ctx.fillStyle = '#6B5549';
  ctx.fillRect(0, 0, S, S);
  applyDeterministicSurfaceGrain(ctx, S, S, 0.025, 4);

  // Subtle marbled stone tonal variation
  const patches: ReadonlyArray<[number, number, number, string]> = [
    [110, 130, 140, 'rgba(92, 72, 60, 0.35)'],
    [360, 390, 160, 'rgba(130, 108, 92, 0.25)'],
    [400, 120, 120, 'rgba(78, 60, 50, 0.32)'],
  ];
  for (const [x, y, rad, col] of patches) {
    const g = ctx.createRadialGradient(x, y, 8, x, y, rad);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(107, 85, 73, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  rCtx.fillStyle = '#323232'; // Low roughness (glossy ceramic finish)
  rCtx.fillRect(0, 0, S, S);

  bCtx.fillStyle = '#C8C8C8';
  bCtx.fillRect(0, 0, S, S);

  // Diagonal cream diamond inlay pattern (45-degree crisscross grid seen in 100152.png)
  ctx.strokeStyle = '#DDD3C4';
  ctx.lineWidth = 10;
  rCtx.strokeStyle = '#868686';
  rCtx.lineWidth = 10;
  bCtx.strokeStyle = '#6A6A6A';
  bCtx.lineWidth = 10;

  for (let offset = -S; offset <= S * 2; offset += 256) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + S, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(offset, S);
    ctx.lineTo(offset + S, 0);
    ctx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(offset, 0);
    rCtx.lineTo(offset + S, S);
    rCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(offset, S);
    rCtx.lineTo(offset + S, 0);
    rCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(offset, 0);
    bCtx.lineTo(offset + S, S);
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(offset, S);
    bCtx.lineTo(offset + S, 0);
    bCtx.stroke();
  }

  // Faint grout seams on tile grid
  ctx.strokeStyle = 'rgba(42, 32, 27, 0.45)';
  ctx.lineWidth = 3;
  bCtx.strokeStyle = '#484848';
  bCtx.lineWidth = 3;
  for (const p of [0, 256]) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, S);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(S, p);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 8.8);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(3.2, 8.8);

  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3.2, 8.8);

  return { map, roughness, bump };
}

function createLatticeTransomTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#E4EBF0';
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#BAC6D0';
  ctx.lineWidth = 5;
  for (let i = -S; i <= S * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, S);
    ctx.lineTo(i + S, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMysteryPosterTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 680;
  const [c, ctx] = makeCanvas(W, H);

  // Soft cool blue-ivory scenic backdrop with silhouette matching left poster in 100152.png
  const skyGrad = ctx.createLinearGradient(0, 0, W, H);
  skyGrad.addColorStop(0, '#D7E2EE');
  skyGrad.addColorStop(0.55, '#6C8CB8');
  skyGrad.addColorStop(1, '#2B3E59');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Stylized mountain silhouette & portrait profile impression
  ctx.fillStyle = 'rgba(42, 62, 92, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.lineTo(140, 170);
  ctx.lineTo(290, 230);
  ctx.lineTo(420, 130);
  ctx.lineTo(W, 210);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(150, 380, 95, 145, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(170, 200, 62, 0, Math.PI * 2);
  ctx.fill();

  // Bottom text caption cleanly matching legible text in 100152.png
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText('MYSTERY OF BEAUTY', W * 0.54, H - 108);
  ctx.font = 'italic 600 24px Georgia, serif';
  ctx.fillText('by', W * 0.54, H - 74);
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText('Leonardo Da Vinci', W * 0.54, H - 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawFramedMonochromePrint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: number,
) {
  ctx.fillStyle = '#20262E';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#F4F6F9';
  ctx.fillRect(x + 12, y + 12, w - 24, h - 24);
  ctx.fillStyle = '#334155';
  const ix = x + 22;
  const iy = y + 22;
  const iw = w - 44;
  const ih = h - 44;
  const grad = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  grad.addColorStop(0, variant % 2 === 0 ? '#CBD5E1' : '#94A3B8');
  grad.addColorStop(1, '#334155');
  ctx.fillStyle = grad;
  ctx.fillRect(ix, iy, iw, ih);

  // Subtle abstract monochrome composition inside mat
  ctx.fillStyle = '#1E293B';
  if (variant % 3 === 0) {
    ctx.beginPath();
    ctx.arc(ix + iw * 0.45, iy + ih * 0.52, Math.min(iw, ih) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant % 3 === 1) {
    ctx.fillRect(ix + iw * 0.2, iy + ih * 0.3, iw * 0.25, ih * 0.65);
    ctx.fillRect(ix + iw * 0.55, iy + ih * 0.45, iw * 0.25, ih * 0.5);
  } else {
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih);
    ctx.lineTo(ix + iw * 0.5, iy + ih * 0.3);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fill();
  }
}

function createSlideDoorArtTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 560;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#EAEEF3';
  ctx.fillRect(0, 0, W, H);

  // Five framed monochrome prints matching Bay 2 arrangement in 100152.png
  drawFramedMonochromePrint(ctx, 28, 28, 215, 145, 0);
  drawFramedMonochromePrint(ctx, 28, 196, 215, 155, 1);
  drawFramedMonochromePrint(ctx, 28, 375, 215, 155, 2);
  drawFramedMonochromePrint(ctx, 265, 28, 218, 185, 1);
  drawFramedMonochromePrint(ctx, 265, 236, 218, 294, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSlideDoorDecalTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 72;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#F3F5F7';
  ctx.fillRect(0, 0, W, H);

  // Red "OPEN ->" badge + "SLIDE DOOR" matching 100152.png
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(24, 14, 130, 44);
  ctx.beginPath();
  ctx.moveTo(154, 8);
  ctx.lineTo(186, 36);
  ctx.lineTo(154, 64);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPEN', 42, 37);

  ctx.fillStyle = '#991B1B';
  ctx.font = '800 28px Arial, sans-serif';
  ctx.fillText('SLIDE DOOR', 206, 37);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFourPrintGalleryTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 560;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#EAEEF3';
  ctx.fillRect(0, 0, W, H);

  // 2x2 framed monochrome gallery prints matching Bay 3 in 100152.png
  drawFramedMonochromePrint(ctx, 28, 36, 215, 220, 0);
  drawFramedMonochromePrint(ctx, 268, 36, 215, 220, 2);
  drawFramedMonochromePrint(ctx, 28, 288, 215, 220, 1);
  drawFramedMonochromePrint(ctx, 268, 288, 215, 220, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkinTypeChartTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 560;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#E8EDF2';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#334E68';
  ctx.textAlign = 'center';
  ctx.font = '700 32px Arial, sans-serif';
  ctx.fillText('Know Your Skin Type?', W / 2, 74);

  // Stylized neutral skin-care educational diagram circles (top 4, bottom 2)
  const drawIcon = (cx: number, cy: number, tone: string) => {
    ctx.fillStyle = '#D3DCE4';
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
  };
  [92, 198, 304, 410].forEach((cx, i) =>
    drawIcon(cx, 200, ['#F3D4C0', '#E8BD9E', '#D59F7D', '#BE8362'][i]!),
  );
  [165, 345].forEach((cx, i) =>
    drawIcon(cx, 370, ['#DFB396', '#C99272'][i]!),
  );

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFrostedPanelTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#EBF1F6');
  g.addColorStop(0.5, '#DFE7EE');
  g.addColorStop(1, '#E7EEF3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle horizontal frosted bands without inventing unreadable doctor names
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(24, 210, 208, 14);
  ctx.fillRect(24, 240, 160, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEndMuralTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 680;
  const [c, ctx] = makeCanvas(W, H);

  // Deep forest green left ambient backdrop transitioning to golden sanctuary glow on right
  const bg = ctx.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#223626');
  bg.addColorStop(0.42, '#4A6B41');
  bg.addColorStop(0.72, '#D7A84A');
  bg.addColorStop(1, '#FCE8A4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle golden halo behind sacred silhouette (Lord Venkateswara mural at corridor end)
  const halo = ctx.createRadialGradient(340, 250, 20, 340, 250, 220);
  halo.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
  halo.addColorStop(0.55, 'rgba(244, 198, 92, 0.5)');
  halo.addColorStop(1, 'rgba(215, 168, 74, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Sacred golden crown & ornate arch silhouette
  ctx.fillStyle = '#B87A14';
  ctx.beginPath();
  ctx.moveTo(285, 185);
  ctx.lineTo(340, 58);
  ctx.lineTo(395, 185);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#C98E24';
  ctx.fillRect(262, 225, 156, 360);

  // White/gold ceremonial garland arcs + white Thirunamam mark hint
  ctx.strokeStyle = '#FFFDF5';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(340, 345, 76, 0.25, Math.PI - 0.25);
  ctx.stroke();

  ctx.strokeStyle = '#1E5B32';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(190, 48);
  ctx.lineTo(204, 510);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCertificateTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 340);
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, 256, 340);
  ctx.strokeStyle = '#1E3A5F';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 220, 304);

  ctx.fillStyle = '#103D39';
  ctx.fillRect(92, 54, 72, 28);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(46, 120, 164, 8);
  ctx.fillRect(62, 146, 132, 6);
  ctx.fillRect(54, 168, 148, 6);
  ctx.fillRect(72, 230, 112, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaitingCorridorTextures(): WaitingCorridorTextures {
  const floor = createFloorTileTextures();
  const contactShadowMap = createSoftContactShadowTexture();
  const latticeTransomMap = createLatticeTransomTexture();
  const mysteryPosterMap = createMysteryPosterTexture();
  const slideDoorArtMap = createSlideDoorArtTexture();
  const slideDoorDecalMap = createSlideDoorDecalTexture();
  const fourPrintGalleryMap = createFourPrintGalleryTexture();
  const skinTypeChartMap = createSkinTypeChartTexture();
  const frostedPanelMap = createFrostedPanelTexture();
  const endMuralMap = createEndMuralTexture();
  const certificateMap = createCertificateTexture();

  return {
    floorTileMap: floor.map,
    floorTileRoughness: floor.roughness,
    floorTileBump: floor.bump,
    contactShadowMap,
    latticeTransomMap,
    mysteryPosterMap,
    slideDoorArtMap,
    slideDoorDecalMap,
    fourPrintGalleryMap,
    skinTypeChartMap,
    frostedPanelMap,
    endMuralMap,
    certificateMap,
    dispose: () => {
      floor.map.dispose();
      floor.roughness.dispose();
      floor.bump.dispose();
      contactShadowMap.dispose();
      latticeTransomMap.dispose();
      mysteryPosterMap.dispose();
      slideDoorArtMap.dispose();
      slideDoorDecalMap.dispose();
      fourPrintGalleryMap.dispose();
      skinTypeChartMap.dispose();
      frostedPanelMap.dispose();
      endMuralMap.dispose();
      certificateMap.dispose();
    },
  };
}
