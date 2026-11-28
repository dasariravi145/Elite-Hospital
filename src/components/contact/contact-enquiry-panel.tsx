'use client';

import { AlertTriangle } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';
import { GeneralEnquiryForm } from '@/components/enquiries/general-enquiry-form';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Contact page general non-medical enquiry panel powered by `POST /api/v1/enquiries`
 * and `GET /api/v1/appointments/configuration`. Enforces medical safety disclaimers,
 * PII/symptom exclusion, idempotency, and honest reception fallback when disabled.
 */
export function ContactEnquiryPanel() {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';

  return (
    <div className="grid grid-cols-1 gap-8 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-10 lg:grid-cols-12 lg:items-start">
      <div className="space-y-5 lg:col-span-5">
        <SectionHeading
          eyebrow={isTelugu ? 'సాధారణ విచారణ' : 'ENQUIRY INTERFACE'}
          title={
            isTelugu
              ? 'వైద్యేతర సాధారణ సమాచార విచారణ'
              : 'Send a non-medical hospital enquiry'
          }
          subtitle={
            isTelugu
              ? 'సాధారణ ఓపీడీ సమయాలు, అడ్మిషన్ విధానాలు లేదా బిల్లింగ్ వివరాల కోసం మా రిసెప్షన్ బృందానికి సందేశం పంపండి లేదా 077998 10077 కు కాల్ చేయండి.'
              : 'Submit a non-medical hospital enquiry for reception review, or call 077998 10077 directly during hospital working hours.'
          }
        />

        <div
          role="note"
          className="rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm text-navy-brand"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-emergency-red">
                {isTelugu
                  ? 'వైద్య అత్యవసర పరిస్థితుల కోసం ఈ ఫారమ్ ఉపయోగించవద్దు'
                  : 'Not for medical emergencies'}
              </p>
              <p className="mt-1 text-caption text-ink-secondary">
                {isTelugu
                  ? `ప్రాణాపాయ పరిస్థితుల్లో వెంటనే 112 కు కాల్ చేయండి లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} ను సంప్రదించండి.`
                  : `For critical emergencies, call 112 immediately. For reception help, call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <GeneralEnquiryForm />
      </div>
    </div>
  );
}
