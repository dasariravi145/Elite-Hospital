import { AlertTriangle, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { cn } from '@/lib/cn';
import { getDictionary } from '@/locales';
import { NavigationAction } from '@/components/layout/navigation-action';
import type { Locale } from '@/types/i18n';

export interface EmergencyContactProps {
  locale?: Locale;
  variant?: 'banner' | 'compact';
  showEmergencyRouteAction?: boolean;
  className?: string;
}

/**
 * Reusable emergency access component prioritizing direct click-to-call
 * and India 112 escalation without alarmist animations or unverified claims.
 */
export function EmergencyContact({
  locale = 'en',
  variant = 'banner',
  showEmergencyRouteAction = true,
  className,
}: EmergencyContactProps) {
  const dict = getDictionary(locale);
  const isCompact = variant === 'compact';

  return (
    <aside
      aria-label={dict.common.emergencyLabel}
      className={cn(
        'rounded-panel border border-emergency-red/25 bg-emergency-soft',
        isCompact ? 'p-4' : 'p-5 sm:p-6',
        className,
      )}
    >
      <div
        className={cn(
          'flex flex-col gap-4',
          !isCompact && 'lg:flex-row lg:items-center lg:justify-between',
        )}
      >
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial bg-emergency-red text-clinical-white">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-body font-semibold text-navy-brand">
              {dict.common.emergencyPromptHeading}
            </p>
            <p className="mt-1 text-body-sm text-ink-secondary">
              {dict.common.emergencyNationalNote}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
          <a
            href="tel:112"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial bg-emergency-red px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emergency-red/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red focus-visible:ring-offset-2"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'te' ? 'జాతీయ అత్యవసర నంబర్: 112' : 'Call 112'}</span>
          </a>

          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial border border-emergency-red/35 bg-clinical-white px-4 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emergency-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red focus-visible:ring-offset-2"
          >
            <Phone className="h-4 w-4 text-emergency-red" aria-hidden="true" />
            <span>
              {dict.common.emergencyCallAction}: {HOSPITAL_CONFIG.contact.primaryDisplay}
            </span>
          </a>

          {showEmergencyRouteAction && (
            <NavigationAction
              routeKey="emergency"
              href="/emergency"
              label={
                locale === 'te' ? 'అత్యవసర సహాయ సమాచారం' : 'Emergency Information'
              }
              className="inline-flex min-h-[44px] items-center justify-center rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
            />
          )}
        </div>
      </div>
    </aside>
  );
}
