import { NavigationAction } from '@/components/layout/navigation-action';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { cn } from '@/lib/cn';
import type { SpecialityRecord } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface CareIndexProps {
  items: ReadonlyArray<SpecialityRecord>;
  locale?: Locale;
  className?: string;
}

/**
 * Numbered editorial navigation index for medical specialities.
 * Index numbers reflect alphabetical/directory sequence only and explicitly avoid
 * implying medical quality ranking.
 */
export function CareIndex({ items, locale = 'en', className }: CareIndexProps) {
  const isTelugu = locale === 'te';

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <p className="text-caption text-ink-muted">
        {isTelugu
          ? 'క్రమ సంఖ్యలు విభాగాల పట్టిక క్రమాన్ని మాత్రమే సూచిస్తాయి; వైద్య నాణ్యత శ్రేణిని కాదు.'
          : 'Directory numbers indicate listing sequence only and do not imply clinical ranking.'}
      </p>

      <ol className="divide-y divide-border-hairline border-y border-border-hairline">
        {items.map((speciality) => (
          <li key={speciality.slug}>
            <NavigationAction
              routeKey="specialityDetail"
              href={`/specialities/${speciality.slug}`}
              label={speciality.name[locale]}
              className="group flex min-h-[64px] w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:bg-ivory-elevated/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <div className="flex items-start gap-4">
                <span className="mt-0.5 font-heading text-body-sm font-semibold tabular-nums text-gold-ink">
                  {speciality.order.toString().padStart(2, '0')}
                </span>
                <div>
                  <span className="block font-heading text-title-sm font-semibold text-navy-brand group-hover:text-emerald-brand">
                    {speciality.name[locale]}
                  </span>
                  <span className="mt-1 block text-body-sm text-ink-secondary">
                    {speciality.summary[locale]}
                  </span>
                </div>
              </div>

              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial border border-emerald-brand/15 bg-sage-brand text-emerald-brand transition-colors group-hover:bg-emerald-brand group-hover:text-clinical-white">
                <SpecialityIcon slug={speciality.slug} />
              </span>
            </NavigationAction>
          </li>
        ))}
      </ol>
    </div>
  );
}
