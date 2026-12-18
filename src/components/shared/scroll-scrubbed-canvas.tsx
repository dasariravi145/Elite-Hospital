'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { MotionValue } from 'motion/react';
import { cn } from '@/lib/cn';

/**
 * Deterministic scroll progress `[0..1]` to discrete sequence frame index mapping.
 * Used for both forward (scroll down) and reverse (scroll up) frame scrubbing.
 */
export function computeSequenceFrameIndex(
  scrollProgress: number,
  frameCount: number,
): number {
  if (!Number.isFinite(frameCount) || frameCount <= 1) {
    return 0;
  }
  const safeProgress = Number.isFinite(scrollProgress)
    ? Math.max(0, Math.min(1, scrollProgress))
    : 0;
  return Math.round(safeProgress * (frameCount - 1));
}

/**
 * Generates padded 1-based WebP sequence URLs (`frame-001.webp` .. `frame-NNN.webp`),
 * with optional cache-busting query token (`?v=...`) when underlying media refreshes.
 */
export function buildSequenceFramePaths(
  directoryUrl: string,
  frameCount: number,
  version?: string,
): ReadonlyArray<string> {
  const cleanDir = directoryUrl.replace(/\/$/, '');
  const safeCount = Math.max(0, Math.floor(frameCount));
  const suffix = version ? `?v=${encodeURIComponent(version)}` : '';
  return Array.from({ length: safeCount }, (_, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    return `${cleanDir}/frame-${num}.webp${suffix}`;
  });
}

export interface ScrollScrubbedPhotoCanvasProps {
  readonly frames: ReadonlyArray<string>;
  readonly width: number;
  readonly height: number;
  readonly posterSrc: string;
  readonly posterAlt: string;
  readonly progress?: MotionValue<number>;
  readonly manualIndex?: number;
  readonly prefersReducedMotion?: boolean;
  readonly isInViewActive?: boolean;
  readonly priority?: boolean;
  readonly className?: string;
}

const MAX_CONCURRENT_DECODES = 3;
const MAX_CACHED_FRAMES = 32;

/**
 * Lightweight progressive HTML Canvas renderer for scroll-scrubbed real photographic
 * sequences. Zero React state updates per scroll tick, bounded concurrency, LRU
 * cache pruning, clean unmount disposal, and instant poster fallback.
 */
export function ScrollScrubbedPhotoCanvas({
  frames,
  width,
  height,
  posterSrc,
  posterAlt,
  progress,
  manualIndex,
  prefersReducedMotion = false,
  isInViewActive = true,
  priority = false,
  className,
}: ScrollScrubbedPhotoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const cacheRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const inflightRef = useRef<Set<number>>(new Set());
  const targetIndexRef = useRef<number>(
    manualIndex ?? (prefersReducedMotion ? Math.max(0, frames.length - 1) : 0),
  );
  const lastDrawnIndexRef = useRef<number>(-1);
  const canvasReadyRef = useRef<boolean>(false);
  const scheduleDrawRef = useRef<(() => void) | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);
  const [canvasReady, setCanvasReady] = useState(false);
  const [canvasFailed, setCanvasFailed] = useState(false);

  // Sync manual index prop cleanly and trigger Canvas redraw without duplicating decode logic
  useEffect(() => {
    if (typeof manualIndex === 'number') {
      targetIndexRef.current = Math.max(0, Math.min(frames.length - 1, manualIndex));
      scheduleDrawRef.current?.();
    }
  }, [manualIndex, frames.length]);

  useEffect(() => {
    mountedRef.current = true;
    const canvas = canvasRef.current;
    const cache = cacheRef.current;
    const inflight = inflightRef.current;

    if (!canvas || prefersReducedMotion || frames.length === 0) {
      return undefined;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      setCanvasFailed(true);
      return undefined;
    }
    ctxRef.current = ctx;

    const syncCanvasDimensions = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.round(rect.width * dpr);
      const nextH = Math.round(rect.height * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        lastDrawnIndexRef.current = -1;
      }
    };

    const drawCoverFrame = (img: HTMLImageElement, idx: number) => {
      if (!mountedRef.current || !ctxRef.current || canvas.width === 0 || canvas.height === 0) {
        return;
      }
      const cw = canvas.width;
      const ch = canvas.height;
      const iw = img.naturalWidth || width;
      const ih = img.naturalHeight || height;
      const scale = Math.max(cw / iw, ch / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) * 0.5;
      const dy = (ch - dh) * 0.5;
      ctxRef.current.drawImage(img, dx, dy, dw, dh);
      lastDrawnIndexRef.current = idx;
      if (!canvasReadyRef.current) {
        canvasReadyRef.current = true;
        setCanvasReady(true);
      }
    };

    const pruneCacheIfNeeded = (centerIdx: number) => {
      if (cache.size <= MAX_CACHED_FRAMES) return;
      let farthestKey = -1;
      let maxDist = -1;
      for (const k of cache.keys()) {
        const d = Math.abs(k - centerIdx);
        if (d > maxDist) {
          maxDist = d;
          farthestKey = k;
        }
      }
      if (farthestKey >= 0) {
        const evicted = cache.get(farthestKey);
        if (evicted) evicted.src = '';
        cache.delete(farthestKey);
      }
    };

    const requestFrameLoad = (idx: number) => {
      if (
        !mountedRef.current ||
        idx < 0 ||
        idx >= frames.length ||
        cache.has(idx) ||
        inflight.has(idx) ||
        inflight.size >= MAX_CONCURRENT_DECODES
      ) {
        return;
      }
      const src = frames[idx];
      if (!src) return;

      inflight.add(idx);
      const img = new window.Image();
      img.decoding = 'async';
      img.onload = () => {
        inflight.delete(idx);
        if (!mountedRef.current) {
          img.src = '';
          return;
        }
        cache.set(idx, img);
        pruneCacheIfNeeded(targetIndexRef.current);
        scheduleDraw();
      };
      img.onerror = () => {
        inflight.delete(idx);
      };
      img.src = src;
    };

    const scheduleDraw = () => {
      if (rafRef.current !== null || !mountedRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        if (!mountedRef.current) return;

        syncCanvasDimensions();
        const desiredIdx = targetIndexRef.current;

        if (lastDrawnIndexRef.current !== desiredIdx) {
          const exact = cache.get(desiredIdx);
          if (exact) {
            drawCoverFrame(exact, desiredIdx);
          } else {
            // Find nearest cached neighbor cleanly so rapid scrubs never flash blank frames
            let bestIdx = -1;
            let bestDist = Infinity;
            for (const cachedIdx of cache.keys()) {
              const d = Math.abs(cachedIdx - desiredIdx);
              if (d < bestDist) {
                bestDist = d;
                bestIdx = cachedIdx;
              }
            }
            if (bestIdx >= 0 && lastDrawnIndexRef.current !== bestIdx) {
              const nearImg = cache.get(bestIdx);
              if (nearImg) drawCoverFrame(nearImg, bestIdx);
            }
            requestFrameLoad(desiredIdx);
          }
        }

        // Progressive window prefetch around current frame only when section is near/active
        if (isInViewActive) {
          const offsets = [0, 1, -1, 2, 3, -2, 4];
          for (const off of offsets) {
            const neighbor = desiredIdx + off;
            if (neighbor >= 0 && neighbor < frames.length && inflight.size < MAX_CONCURRENT_DECODES) {
              requestFrameLoad(neighbor);
            }
          }
        }
      });
    };

    scheduleDrawRef.current = scheduleDraw;
    syncCanvasDimensions();
    scheduleDraw();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncCanvasDimensions();
            scheduleDraw();
          })
        : null;
    resizeObserver?.observe(canvas);

    const unsubscribeScroll = progress?.on('change', (val) => {
      const nextIdx = computeSequenceFrameIndex(val, frames.length);
      if (nextIdx !== targetIndexRef.current) {
        targetIndexRef.current = nextIdx;
        scheduleDraw();
      }
    });

    return () => {
      mountedRef.current = false;
      scheduleDrawRef.current = null;
      unsubscribeScroll?.();
      resizeObserver?.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      for (const img of cache.values()) {
        img.src = '';
      }
      cache.clear();
      inflight.clear();
      ctxRef.current = null;
    };
  }, [frames, height, width, isInViewActive, prefersReducedMotion, progress]);

  return (
    <div className={cn('relative overflow-hidden bg-[#0B2226]', className)}>
      {/* Instant semantic poster backing — immediately visible on SSR and when reduced motion or fallback applies */}
      <Image
        src={posterSrc}
        alt={posterAlt}
        fill
        unoptimized
        priority={priority}
        sizes="100vw"
        className={cn(
          'object-cover transition-opacity duration-200',
          !prefersReducedMotion && !canvasFailed && canvasReady ? 'opacity-0' : 'opacity-100',
        )}
      />

      {!prefersReducedMotion && !canvasFailed && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={cn(
            'absolute inset-0 h-full w-full block transition-opacity duration-200',
            canvasReady ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </div>
  );
}
