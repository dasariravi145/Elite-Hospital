'use client';

import { useRef, type ReactNode } from 'react';
import { motion, MotionConfig, useScroll, useTransform } from 'motion/react';
import {
  ELITE_EASE,
  IMAGE_REVEAL_TRANSITION,
  SECTION_ENTRANCE_TRANSITION,
} from '@/lib/motion';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export interface EditorialRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Restrained vertical entrance. Content starts visible immediately when the user
 * prefers reduced motion so critical clinical information is never delayed.
 */
export function EditorialReveal({
  children,
  delay = 0,
  className,
}: EditorialRevealProps) {
  const prefersReduced = usePrefersReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 1, y: 6 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ ...SECTION_ENTRANCE_TRANSITION, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface ImageRevealProps {
  children: ReactNode;
  className?: string;
}

export function ImageReveal({ children, className }: ImageRevealProps) {
  const prefersReduced = usePrefersReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 1, scale: 0.99 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={IMAGE_REVEAL_TRANSITION}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface SubtleTransitionPanelProps {
  children: ReactNode;
  className?: string;
}

export function SubtleTransitionPanel({
  children,
  className,
}: SubtleTransitionPanelProps) {
  const prefersReduced = usePrefersReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: ELITE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface CinematicScrollFrameProps {
  children: ReactNode;
  className?: string;
}

/**
 * Scroll-linked GPU-composited architectural frame (transform + opacity only).
 * Reversible on bidirectional scroll and falls back immediately under reduced motion.
 */
export function CinematicScrollFrame({
  children,
  className,
}: CinematicScrollFrameProps) {
  const prefersReduced = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const scale = useTransform(scrollYProgress, [0, 0.28, 0.72, 1], [0.975, 1, 1, 0.985]);
  const y = useTransform(scrollYProgress, [0, 0.28, 0.72, 1], [18, 0, 0, -12]);
  const opacity = useTransform(scrollYProgress, [0, 0.2, 0.8, 1], [0.9, 1, 1, 0.92]);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={containerRef} className={className}>
      <motion.div style={{ scale, y, opacity, willChange: 'transform, opacity' }}>
        {children}
      </motion.div>
    </div>
  );
}

export interface CinematicChapterRevealProps {
  children: ReactNode;
  className?: string;
}

/**
 * Reversible scroll-scrubbed depth reveal for editorial chapters.
 * Content remains readable on first paint and animates only GPU transforms/opacity.
 */
export function CinematicChapterReveal({
  children,
  className,
}: CinematicChapterRevealProps) {
  const prefersReduced = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 95%', 'end 10%'],
  });

  const y = useTransform(scrollYProgress, [0, 0.22, 0.85, 1], [14, 0, 0, -8]);
  const opacity = useTransform(scrollYProgress, [0, 0.18, 0.88, 1], [0.92, 1, 1, 0.94]);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={containerRef} className={className}>
      <motion.div style={{ y, opacity, willChange: 'transform, opacity' }}>
        {children}
      </motion.div>
    </div>
  );
}
