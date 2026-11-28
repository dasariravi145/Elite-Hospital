import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'emergency';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-emerald-brand text-clinical-white hover:bg-emerald-deep active:bg-emerald-deep border border-transparent shadow-sm',
  secondary:
    'bg-sage-brand text-emerald-brand hover:bg-emerald-brand/15 border border-emerald-brand/15',
  outline:
    'bg-clinical-white text-navy-brand border border-border-hairline hover:border-emerald-brand hover:text-emerald-brand',
  ghost:
    'bg-transparent text-navy-brand border border-transparent hover:bg-emerald-brand/5',
  emergency:
    'bg-emergency-red text-clinical-white hover:bg-emergency-red/90 border border-transparent shadow-sm',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 py-2 text-caption font-semibold',
  md: 'min-h-[44px] px-5 py-2.5 text-body-sm font-semibold',
  lg: 'min-h-[52px] px-7 py-3.5 text-body font-semibold',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={cn(
          'inline-flex items-center justify-center gap-2.5 rounded-editorial transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  },
);

Button.displayName = 'Button';

export interface EmergencyCallButtonProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  label?: string;
  showNumber?: boolean;
  size?: ButtonSize;
}

/**
 * Dedicated emergency call action reserving Emergency Red (#B42318) strictly
 * for urgent contact guidance and emergency helpline links.
 */
export function EmergencyCallButton({
  className,
  label = 'Hospital Contact',
  showNumber = true,
  size = 'md',
  ...props
}: EmergencyCallButtonProps) {
  return (
    <a
      href={HOSPITAL_CONFIG.contact.telHref}
      className={cn(
        'inline-flex items-center justify-center gap-2.5 rounded-editorial bg-emergency-red text-clinical-white transition-colors duration-150 hover:bg-emergency-red/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red focus-visible:ring-offset-2',
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        {label}
        {showNumber ? `: ${HOSPITAL_CONFIG.contact.primaryDisplay}` : ''}
      </span>
    </a>
  );
}
