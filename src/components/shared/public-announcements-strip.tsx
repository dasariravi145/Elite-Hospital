'use client';

import { Megaphone } from 'lucide-react';
import type { HospitalAnnouncementEntity } from '@/domain/admin/cms-types';
import { useLanguage } from '@/hooks/use-language';

export interface PublicAnnouncementsStripProps {
  readonly announcements: ReadonlyArray<HospitalAnnouncementEntity>;
}

/**
 * Displays active, time-bounded, published hospital operational announcements
 * without promotional clutter or fabricated urgency.
 */
export function PublicAnnouncementsStrip({
  announcements,
}: PublicAnnouncementsStripProps) {
  const { locale } = useLanguage();
  if (announcements.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={locale === 'te' ? 'ఆసుపత్రి ప్రకటనలు' : 'Hospital Announcements'}
      className="border-b border-border-hairline bg-sage-brand/35 py-3"
    >
      <div className="mx-auto flex max-w-content flex-col gap-2 px-4 sm:px-6 lg:px-8">
        {announcements.map((item) => (
          <div
            key={item.id}
            role="note"
            className="flex items-start gap-2.5 text-body-sm text-navy-brand"
          >
            <Megaphone
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">{item.title[locale]}: </span>
              <span className="text-ink-secondary">{item.message[locale]}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
