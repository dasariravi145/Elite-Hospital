import * as THREE from 'three';

/**
 * Applies subtle deterministic micro-grain modulation across a 2D procedural canvas
 * so matte plaster, stone tiles, woven fabric, and concrete read naturally
 * under physically based lighting without noisy randomness or external assets.
 */
export function applyDeterministicSurfaceGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  maxAlpha = 0.05,
  cellSize = 4,
): void {
  let seed = 1337;
  for (let y = 0; y < height; y += cellSize) {
    for (let x = 0; x < width; x += cellSize) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = (seed & 0xff) / 255;
      const isDark = n < 0.5;
      const alpha = (Math.abs(n - 0.5) * 2 * maxAlpha).toFixed(3);
      ctx.fillStyle = isDark ? `rgba(18, 22, 26, ${alpha})` : `rgba(255, 252, 246, ${alpha})`;
      ctx.fillRect(x, y, cellSize, cellSize);
    }
  }
}

/**
 * Generates a soft elliptical radial gradient texture used for realistic
 * furniture-to-floor contact shadows without adding extra shadow-casting lights.
 */
export function createSoftContactShadowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create contact shadow 2D canvas context.');
  }

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  grad.addColorStop(0, 'rgba(18, 24, 30, 0.42)');
  grad.addColorStop(0.55, 'rgba(18, 24, 30, 0.2)');
  grad.addColorStop(1, 'rgba(18, 24, 30, 0)');

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
