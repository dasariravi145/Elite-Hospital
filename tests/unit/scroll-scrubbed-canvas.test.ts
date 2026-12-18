import { describe, expect, it } from 'vitest';
import {
  buildSequenceFramePaths,
  computeSequenceFrameIndex,
} from '@/components/shared/scroll-scrubbed-canvas';

describe('Prompt 4A — Scroll-Scrubbed Photographic Canvas Mapping', () => {
  it('deterministically maps forward and reverse scroll progress [0..1] to discrete frame indices', () => {
    expect(computeSequenceFrameIndex(0, 24)).toBe(0);
    expect(computeSequenceFrameIndex(0.5, 24)).toBe(12);
    expect(computeSequenceFrameIndex(1, 24)).toBe(23);

    // Reverse scrubbing backward reproduces exact symmetrical indices
    expect(computeSequenceFrameIndex(0.25, 20)).toBe(5);
    expect(computeSequenceFrameIndex(0.75, 20)).toBe(14);
    expect(computeSequenceFrameIndex(0.25, 20)).toBe(5);
  });

  it('safely clamps out-of-range, NaN, and degenerate frame counts', () => {
    expect(computeSequenceFrameIndex(-0.4, 24)).toBe(0);
    expect(computeSequenceFrameIndex(1.8, 24)).toBe(23);
    expect(computeSequenceFrameIndex(Number.NaN, 24)).toBe(0);
    expect(computeSequenceFrameIndex(0.5, 1)).toBe(0);
    expect(computeSequenceFrameIndex(0.5, 0)).toBe(0);
  });

  it('generates padded 1-based WebP frame paths cleanly', () => {
    const paths = buildSequenceFramePaths('/images/hospital-cinematic/sequences/opening', 3);
    expect(paths).toEqual([
      '/images/hospital-cinematic/sequences/opening/frame-001.webp',
      '/images/hospital-cinematic/sequences/opening/frame-002.webp',
      '/images/hospital-cinematic/sequences/opening/frame-003.webp',
    ]);

    const versioned = buildSequenceFramePaths(
      '/images/hospital-cinematic/sequences/opening',
      2,
      '20261218-ai100334',
    );
    expect(versioned).toEqual([
      '/images/hospital-cinematic/sequences/opening/frame-001.webp?v=20261218-ai100334',
      '/images/hospital-cinematic/sequences/opening/frame-002.webp?v=20261218-ai100334',
    ]);
  });
});
