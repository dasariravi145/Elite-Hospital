import { Lock } from 'lucide-react';
import { getDictionary } from '@/locales';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { StatusIndicator } from '@/components/ui/badge';
import type { Locale } from '@/types/i18n';

export function AdminAuthGate({ locale = 'en' }: { locale?: Locale }) {
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-reading rounded-panel border border-border-hairline bg-clinical-white p-8 shadow-editorial">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-5">
        <div className="flex items-center gap-3.5">
          <MedicalIconWrapper tone="emerald">
            <Lock className="h-5 w-5" />
          </MedicalIconWrapper>
          <h1 className="font-heading text-title-md font-semibold text-navy-brand">
            {dict.admin.authRequiredTitle}
          </h1>
        </div>
        <StatusIndicator label="Restricted · noindex" tone="gold" />
      </div>

      <p className="mt-5 text-body text-ink-secondary">
        {dict.admin.authRequiredDescription}
      </p>
      <p className="mt-3 text-body-sm text-ink-muted">{dict.admin.restrictedNotice}</p>
    </div>
  );
}
