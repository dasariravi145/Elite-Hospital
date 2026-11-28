import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import {
  Container,
  EditorialGrid,
  Section,
  type ContainerWidth,
  type SectionSurface,
} from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

export interface SignatureEditorialLineProps {
  tone?: 'gold' | 'emerald';
  width?: 'sm' | 'md' | 'full';
  className?: string;
}

const LINE_WIDTH = {
  sm: 'w-10',
  md: 'w-20',
  full: 'w-full',
} as const;

export function SignatureEditorialLine({
  tone = 'gold',
  width = 'md',
  className,
}: SignatureEditorialLineProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'block h-[2px]',
        LINE_WIDTH[width],
        tone === 'gold' ? 'bg-gold-brand' : 'bg-emerald-brand',
        className,
      )}
    />
  );
}

export interface EditorialDividerProps {
  accent?: boolean;
  className?: string;
}

export function EditorialDivider({ accent = false, className }: EditorialDividerProps) {
  return (
    <div className={cn('relative w-full py-2', className)} aria-hidden="true">
      <div className="h-px w-full bg-border-hairline" />
      {accent && (
        <div className="absolute left-0 top-2 h-px w-16 bg-gold-brand" />
      )}
    </div>
  );
}

export interface EditorialSectionProps {
  id?: string;
  surface?: SectionSurface;
  width?: ContainerWidth;
  withTopDivider?: boolean;
  children: ReactNode;
  className?: string;
}

export function EditorialSection({
  id,
  surface = 'ivory',
  width = 'editorial',
  withTopDivider = false,
  children,
  className,
}: EditorialSectionProps) {
  return (
    <Section
      id={id}
      surface={surface}
      className={cn(withTopDivider && 'border-t border-border-hairline', className)}
    >
      <Container width={width}>{children}</Container>
    </Section>
  );
}

export interface SectionIntroductionProps {
  eyebrow?: string;
  title: string;
  intro?: string;
  actions?: ReactNode;
  tone?: 'dark' | 'light';
  className?: string;
}

export function SectionIntroduction({
  eyebrow,
  title,
  intro,
  actions,
  tone = 'dark',
  className,
}: SectionIntroductionProps) {
  return (
    <SectionHeading
      eyebrow={eyebrow}
      title={title}
      subtitle={intro}
      actions={actions}
      tone={tone}
      className={className}
    />
  );
}

export interface SplitFeatureProps {
  left: ReactNode;
  right: ReactNode;
  ratio?: '5-7' | '7-5' | '4-8' | '6-6';
  align?: 'start' | 'center';
  className?: string;
}

/**
 * Asymmetric split composition preserving natural DOM reading order across breakpoints.
 */
export function SplitFeature({
  left,
  right,
  ratio = '5-7',
  align = 'center',
  className,
}: SplitFeatureProps) {
  return (
    <EditorialGrid
      ratio={ratio}
      className={cn(align === 'center' ? 'items-center' : 'items-start', className)}
    >
      <div>{left}</div>
      <div>{right}</div>
    </EditorialGrid>
  );
}

export function ImageLedFeature({
  media,
  content,
  className,
}: {
  media: ReactNode;
  content: ReactNode;
  className?: string;
}) {
  return (
    <SplitFeature
      left={media}
      right={content}
      ratio="7-5"
      align="center"
      className={className}
    />
  );
}

export function TextLedFeature({
  content,
  media,
  className,
}: {
  content: ReactNode;
  media: ReactNode;
  className?: string;
}) {
  return (
    <SplitFeature
      left={content}
      right={media}
      ratio="5-7"
      align="center"
      className={className}
    />
  );
}

export function FullWidthFeature({
  children,
  surface = 'sage',
  className,
}: {
  children: ReactNode;
  surface?: SectionSurface;
  className?: string;
}) {
  return (
    <EditorialSection surface={surface} width="editorial" className={className}>
      {children}
    </EditorialSection>
  );
}

export function AsymmetricComposition({
  primary,
  secondary,
  className,
}: {
  primary: ReactNode;
  secondary: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12', className)}>
      <div className="lg:col-span-7">{primary}</div>
      <div className="lg:col-span-5">{secondary}</div>
    </div>
  );
}

export interface ClinicalInfoFrameProps {
  title?: string;
  eyebrow?: string;
  headingAs?: 'h2' | 'h3';
  tone?: 'white' | 'ivory' | 'sage';
  children: ReactNode;
  className?: string;
}

const FRAME_SURFACES = {
  white: 'bg-clinical-white',
  ivory: 'bg-ivory-elevated',
  sage: 'bg-sage-brand/45',
} as const;

/**
 * Refined bordered clinical information frame for OPD schedules, patient guidance,
 * and structured hospital facts.
 */
export function ClinicalInfoFrame({
  title,
  eyebrow,
  headingAs: HeadingTag = 'h3',
  tone = 'white',
  children,
  className,
}: ClinicalInfoFrameProps) {
  return (
    <div
      className={cn(
        'rounded-panel border border-border-hairline p-6 shadow-editorial sm:p-8',
        FRAME_SURFACES[tone],
        className,
      )}
    >
      {(eyebrow || title) && (
        <div className="mb-5 border-b border-border-hairline pb-4">
          {eyebrow && (
            <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
              {eyebrow}
            </p>
          )}
          {title && (
            <HeadingTag className="mt-1 font-heading text-title-sm font-semibold text-navy-brand">
              {title}
            </HeadingTag>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
