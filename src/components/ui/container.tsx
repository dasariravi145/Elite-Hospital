import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ContainerWidth = 'reading' | 'editorial' | 'wide';

const WIDTH_CLASSES: Record<ContainerWidth, string> = {
  reading: 'max-w-reading',
  editorial: 'max-w-editorial',
  wide: 'max-w-[88rem]',
};

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  width?: ContainerWidth;
  children: ReactNode;
}

export function Container({
  width = 'editorial',
  className,
  children,
  ...props
}: ContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full px-5 sm:px-8 lg:px-10', WIDTH_CLASSES[width], className)}
      {...props}
    >
      {children}
    </div>
  );
}

export type SectionSurface = 'ivory' | 'white' | 'sage' | 'emerald';

const SURFACE_CLASSES: Record<SectionSurface, string> = {
  ivory: 'bg-ivory-brand text-ink-primary',
  white: 'bg-clinical-white text-ink-primary',
  sage: 'bg-sage-brand/60 text-ink-primary',
  emerald: 'bg-emerald-brand text-clinical-white',
};

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  surface?: SectionSurface;
  children: ReactNode;
}

export function Section({
  surface = 'ivory',
  className,
  children,
  ...props
}: SectionProps) {
  return (
    <section
      className={cn('py-8 sm:py-12 lg:py-16', SURFACE_CLASSES[surface], className)}
      {...props}
    >
      {children}
    </section>
  );
}

export interface EditorialGridProps extends HTMLAttributes<HTMLDivElement> {
  ratio?: '5-7' | '7-5' | '4-8' | '6-6';
  children: ReactNode;
}

const RATIO_CLASSES = {
  '5-7': 'lg:grid-cols-12 [&>*:first-child]:lg:col-span-5 [&>*:last-child]:lg:col-span-7',
  '7-5': 'lg:grid-cols-12 [&>*:first-child]:lg:col-span-7 [&>*:last-child]:lg:col-span-5',
  '4-8': 'lg:grid-cols-12 [&>*:first-child]:lg:col-span-4 [&>*:last-child]:lg:col-span-8',
  '6-6': 'lg:grid-cols-2',
} as const;

/**
 * Asymmetric editorial composition grid encouraging structured medical storytelling
 * without repetitive uniform card columns.
 */
export function EditorialGrid({
  ratio = '5-7',
  className,
  children,
  ...props
}: EditorialGridProps) {
  return (
    <div
      className={cn('grid grid-cols-1 gap-6 sm:gap-8 lg:gap-12', RATIO_CLASSES[ratio], className)}
      {...props}
    >
      {children}
    </div>
  );
}
