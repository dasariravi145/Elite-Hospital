'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isPathActive, isRouteAvailable } from '@/config/navigation';
import { cn } from '@/lib/cn';
import { useScheduledFeatureNotice } from '@/components/shared/global-overlay-provider';

export interface NavigationActionProps {
  routeKey: string;
  href: string;
  label: string;
  className?: string;
  activeClassName?: string;
  onNavigate?: () => void;
  children?: ReactNode;
}

/**
 * Resolves navigation items safely: renders an active Next.js Link when the target
 * route is implemented, or opens an honest availability notice dialog with reception
 * contact options when the route is scheduled for a future prompt.
 */
export function NavigationAction({
  routeKey,
  href,
  label,
  className,
  activeClassName,
  onNavigate,
  children,
}: NavigationActionProps) {
  const pathname = usePathname() ?? '/';
  const { openScheduledNotice } = useScheduledFeatureNotice();
  const available = isRouteAvailable(routeKey);
  const active = available && isPathActive(pathname, href);

  if (available) {
    return (
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(className, active && activeClassName)}
      >
        {children ?? label}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        onNavigate?.();
        openScheduledNotice(label);
      }}
      aria-haspopup="dialog"
      className={cn('text-left', className)}
    >
      {children ?? label}
    </button>
  );
}
