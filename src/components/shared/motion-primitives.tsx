'use client';

import type { ReactNode } from 'react';
import { motion, MotionConfig } from 'motion/react';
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
