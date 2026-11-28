import { CalendarCheck2, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import type { Locale } from '@/types/i18n';

export function AppointmentFoundationNotice({ locale = 'en' }: { locale?: Locale }) {
  const isTelugu = locale === 'te';

  return (
    <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <MedicalIconWrapper tone="ivory">
          <CalendarCheck2 className="h-5 w-5" />
        </MedicalIconWrapper>
        <div>
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
            {isTelugu
              ? 'అపాయింట్‌మెంట్ బుకింగ్ & రిసెప్షన్ ధృవీకరణ'
              : 'Appointment Request & Reception Confirmation Policy'}
          </h3>
          <p className="mt-2 text-body-sm text-ink-secondary">
            {isTelugu
              ? 'వైద్యుల సమయ పట్టిక ఖరారైన తర్వాత ఆన్‌లైన్ అపాయింట్‌మెంట్ అభ్యర్థనలు అందుబాటులోకి వస్తాయి. ప్రతీ అపాయింట్‌మెంట్ రిసెప్షన్ సమయ నిర్ధారణ తర్వాత మాత్రమే ఖరారు చేయబడుతుంది.'
              : 'Online appointment scheduling is prepared at the schema and lifecycle contract level and will open in an upcoming phase once consultant rosters are verified. Appointments are never confirmed without verified slot availability and reception approval.'}
          </p>
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>
              {isTelugu
                ? `రిసెప్షన్: ${HOSPITAL_CONFIG.contact.primaryDisplay}`
                : `Call Reception: ${HOSPITAL_CONFIG.contact.primaryDisplay}`}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
