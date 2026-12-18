'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { VirtualTourLoading } from './virtual-tour-loading';

const LazyVirtualTourExperience = dynamic(
  () =>
    import('./virtual-tour-experience').then(
      (mod) => mod.VirtualTourExperience,
    ),
  {
    ssr: false,
    loading: () => <VirtualTourLoading />,
  },
);

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

/**
 * Client-only lazy boundary for `/virtual-tour`.
 * Prevents Three.js / React Three Fiber from ever loading on SSR or on any
 * standard Elite Hospital route.
 */
export function VirtualTourLoader() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    setWebglAvailable(detectWebGLSupport());
  }, []);

  if (webglAvailable === null) {
    return <VirtualTourLoading />;
  }

  return (
    <LazyVirtualTourExperience
      webglAvailable={webglAvailable}
      prefersReducedMotion={prefersReducedMotion}
    />
  );
}
