import { ShieldAlert } from 'lucide-react';
import { getDictionary } from '@/locales';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import type { Locale } from '@/types/i18n';

export function AssistantSafetyNotice({ locale = 'en' }: { locale?: Locale }) {
  const dict = getDictionary(locale);

  return (
    <div className="rounded-panel border border-border-hairline bg-clinical-white p-5 sm:p-6">
      <div className="flex items-start gap-3.5">
        <MedicalIconWrapper tone="sage">
          <ShieldAlert className="h-5 w-5" />
        </MedicalIconWrapper>
        <div>
          <p className="font-heading text-body font-semibold text-navy-brand">
            {dict.assistant.name}
          </p>
          <p className="mt-1 text-body-sm text-ink-secondary">
            {dict.assistant.safetyNotice}
          </p>
          <p className="mt-2 text-caption text-ink-muted">
            {dict.common.emergencyNationalNote}
          </p>
        </div>
      </div>
    </div>
  );
}
