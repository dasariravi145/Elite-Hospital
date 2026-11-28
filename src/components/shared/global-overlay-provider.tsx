'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { CalendarClock, MapPin, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';
import { Modal } from '@/components/ui/modal';
import { StatusIndicator } from '@/components/ui/badge';

interface ScheduledNoticeContextValue {
  openScheduledNotice: (sectionLabel?: string) => void;
  closeScheduledNotice: () => void;
}

const ScheduledNoticeContext = createContext<ScheduledNoticeContextValue | null>(null);

/**
 * Global overlay provider coordinating accessible toasts and honest
 * feature-availability notices across public navigation without state bloat.
 */
export function GlobalOverlayProvider({ children }: { children: ReactNode }) {
  const { locale, dict } = useLanguage();
  const [noticeSection, setNoticeSection] = useState<string | null>(null);

  const openScheduledNotice = useCallback((sectionLabel?: string) => {
    setNoticeSection(sectionLabel ?? dict.common.hospitalName);
  }, [dict.common.hospitalName]);

  const closeScheduledNotice = useCallback(() => {
    setNoticeSection(null);
  }, []);

  const contextValue = useMemo<ScheduledNoticeContextValue>(
    () => ({ openScheduledNotice, closeScheduledNotice }),
    [openScheduledNotice, closeScheduledNotice],
  );

  return (
    <ScheduledNoticeContext.Provider value={contextValue}>
      {children}

      <Modal
        open={noticeSection !== null}
        onClose={closeScheduledNotice}
        title={
          noticeSection
            ? `${noticeSection} — ${dict.navigation.scheduledNoticeTitle}`
            : dict.navigation.scheduledNoticeTitle
        }
        closeLabel={dict.common.closeModal}
      >
        <div className="flex flex-col gap-4">
          <div>
            <StatusIndicator
              label={dict.navigation.scheduledNoticeEyebrow}
              tone="gold"
            />
          </div>

          <div className="flex items-start gap-3 rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
            <CalendarClock
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
              aria-hidden="true"
            />
            <p className="text-body-sm text-ink-secondary">
              {dict.navigation.scheduledNoticeBody}
            </p>
          </div>

          <div className="rounded-editorial border border-border-hairline bg-clinical-white p-4 text-body-sm">
            <p className="font-semibold text-navy-brand">
              {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
            </p>
            <p className="mt-1 text-ink-secondary">
              {HOSPITAL_CONFIG.opdSchedule.sessions
                .map((s) => `${s.label[locale]}: ${s.displayRange[locale]}`)
                .join(' · ')}
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>
                {dict.navigation.scheduledNoticeCallLabel}:{' '}
                {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>

            <a
              href={HOSPITAL_CONFIG.address.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
            >
              <MapPin className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span>{dict.common.getDirections}</span>
            </a>
          </div>
        </div>
      </Modal>
    </ScheduledNoticeContext.Provider>
  );
}

export function useScheduledFeatureNotice(): ScheduledNoticeContextValue {
  const ctx = useContext(ScheduledNoticeContext);
  if (!ctx) {
    return {
      openScheduledNotice: () => {},
      closeScheduledNotice: () => {},
    };
  }
  return ctx;
}
