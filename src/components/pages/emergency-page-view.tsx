'use client';

import {
  AlertTriangle,
  Clock,
  Info,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { EMERGENCY_SERVICE_CONFIG } from '@/config/emergency';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { ClinicalInfoFrame, EditorialSection } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export function EmergencyPageView() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const emergencyFaqs = [
    {
      id: 'emg-life-threatening',
      question: {
        en: 'What should I do in a life-threatening emergency?',
        te: 'ప్రాణాపాయ అత్యవసర పరిస్థితిలో నేను ఏమి చేయాలి?',
      },
      answer: {
        en: 'Call 112 immediately (India’s national emergency helpline) or go directly to the nearest emergency medical facility without delay. Do not wait for a hospital callback in a critical emergency.',
        te: 'వెంటనే భారత జాతీయ అత్యవసర నంబర్ 112 కు కాల్ చేయండి లేదా దగ్గరలోని అత్యవసర వైద్య కేంద్రానికి వెళ్లండి. ఆసుపత్రి నుండి తిరిగి కాల్ కోసం వేచి ఉండకండి.',
      },
    },
    {
      id: 'emg-contact-hospital',
      question: {
        en: 'How can I contact Elite Hospital?',
        te: 'ఎలైట్ హాస్పిటల్‌ను ఎలా సంప్రదించాలి?',
      },
      answer: {
        en: `You can call Elite Hospital’s general hospital telephone number at ${EMERGENCY_SERVICE_CONFIG.generalHospitalContact.display} (${EMERGENCY_SERVICE_CONFIG.generalHospitalContact.internationalDisplay}). This number is labelled as our general contact and is not confirmed as a dedicated emergency hotline.`,
        te: `మీరు ఎలైట్ హాస్పిటల్ సాధారణ ఫోన్ నంబర్ ${EMERGENCY_SERVICE_CONFIG.generalHospitalContact.display} కు కాల్ చేయవచ్చు. ఇది ప్రత్యేక అత్యవసర హాట్‌లైన్ కాదు.`,
      },
    },
    {
      id: 'emg-location',
      question: {
        en: 'Where is Elite Hospital located?',
        te: 'ఎలైట్ హాస్పిటల్ ఎక్కడ ఉంది?',
      },
      answer: {
        en: HOSPITAL_CONFIG.address.formatted.en,
        te: HOSPITAL_CONFIG.address.formatted.te,
      },
    },
    {
      id: 'emg-directions',
      question: {
        en: 'How can I get directions?',
        te: 'ఆసుపత్రికి దారి ఎలా చూడాలి?',
      },
      answer: {
        en: `Use the Get Directions link on this page to open ${HOSPITAL_CONFIG.address.formatted.en} in Google Maps, or call ${EMERGENCY_SERVICE_CONFIG.generalHospitalContact.display} for campus route guidance.`,
        te: `ఈ పేజీలోని "దారి చూడండి" లింక్ ద్వారా Google Maps లో చిరునామాను తెరవండి లేదా ${EMERGENCY_SERVICE_CONFIG.generalHospitalContact.display} కు కాల్ చేయండి.`,
      },
    },
    {
      id: 'emg-dedicated-dept',
      question: {
        en: 'Is a dedicated emergency department available?',
        te: 'ప్రత్యేక అత్యవసర విభాగం (Emergency Department) అందుబాటులో ఉందా?',
      },
      answer: {
        en: 'Whether a dedicated 24-hour emergency department operates separately from general hospital hours has not yet been confirmed by hospital management. Always call 112 for critical emergencies or confirm directly with hospital staff on 077998 10077 before travelling.',
        te: 'ప్రత్యేక 24 గంటల అత్యవసర విభాగం వేళలు ఆసుపత్రి యాజమాన్యంచే విడిగా నిర్ధారించబడలేదు. ప్రాణాపాయ పరిస్థితుల్లో 112 కు కాల్ చేయండి.',
      },
    },
    {
      id: 'emg-ambulance',
      question: {
        en: 'Is ambulance assistance available?',
        te: 'అంబులెన్స్ సహాయం అందుబాటులో ఉందా?',
      },
      answer: {
        en: 'Ambulance availability or dispatch via Elite Hospital has not been confirmed. In urgent medical emergencies requiring emergency transport, dial 112 immediately.',
        te: 'ఎలైట్ హాస్పిటల్ వద్ద అంబులెన్స్ లభ్యత ఇంకా నిర్ధారించబడలేదు. అత్యవసర అంబులెన్స్ సహాయం కోసం వెంటనే 112 కు కాల్ చేయండి.',
      },
    },
  ];

  const verificationRows = [
    {
      key: 'general-opd',
      label: isTelugu ? 'సాధారణ ఓపీడీ సమయాలు (తాత్కాలికం)' : 'General OPD Hours (Provisional)',
      value: `${HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]} · 9:30 AM – 1:30 PM & 4:00 PM – 7:30 PM (IST)`,
    },
    {
      key: 'ed-hours',
      label: EMERGENCY_SERVICE_CONFIG.emergencyDepartmentAvailability.label[locale],
      value: isTelugu
        ? 'విడిగా నిర్ధారించబడలేదు (తెలియదు)'
        : 'Not separately confirmed (unknown)',
      note: EMERGENCY_SERVICE_CONFIG.emergencyDepartmentAvailability.publicNote[locale],
    },
    {
      key: 'ed-phone',
      label: EMERGENCY_SERVICE_CONFIG.dedicatedEmergencyTelephone.label[locale],
      value: isTelugu
        ? 'ప్రత్యేక అత్యవసర నంబర్ నిర్ధారించబడలేదు'
        : 'None confirmed (077998 10077 is general contact)',
      note: EMERGENCY_SERVICE_CONFIG.generalHospitalContact.note[locale],
    },
    {
      key: 'ed-specialist',
      label: EMERGENCY_SERVICE_CONFIG.emergencySpecialistAvailability.label[locale],
      value: isTelugu ? 'నిర్ధారించవలసి ఉంది' : 'Unconfirmed — check by phone',
      note: EMERGENCY_SERVICE_CONFIG.emergencySpecialistAvailability.publicNote[locale],
    },
    {
      key: 'ambulance',
      label: EMERGENCY_SERVICE_CONFIG.ambulanceAvailability.label[locale],
      value: isTelugu ? 'నిర్ధారించబడలేదు' : 'Not confirmed',
      note: EMERGENCY_SERVICE_CONFIG.ambulanceAvailability.publicNote[locale],
    },
  ];

  return (
    <>
      {/* 01–04: Immediate Access Emergency Hero (No decorative images delaying numbers) */}
      <section
        aria-labelledby="emergency-hero-heading"
        className="border-b border-emergency-red/25 bg-clinical-white pb-12 pt-6 sm:pb-16 sm:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-6"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.treatments.emergencyAssistance,
                href: '/emergency',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-5 rounded-panel border-2 border-emergency-red/30 bg-emergency-soft p-6 sm:p-8 lg:col-span-7">
              <div className="inline-flex items-center gap-2.5 text-caption font-semibold uppercase tracking-[0.12em] text-emergency-red">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isTelugu ? 'తక్షణ సహాయ సమాచారం' : 'IMMEDIATE EMERGENCY GUIDANCE'}
                </span>
              </div>

              <h1
                id="emergency-hero-heading"
                className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
              >
                {dict.common.emergencyPromptHeading}
              </h1>

              <p className="max-w-reading text-body-lg text-navy-brand">
                {isTelugu
                  ? 'ప్రాణాపాయ అత్యవసర పరిస్థితిలో వెంటనే 112 కు కాల్ చేయండి లేదా తక్షణ అత్యవసర వైద్య సహాయాన్ని పొందండి.'
                  : 'For a life-threatening emergency, call 112 or seek immediate emergency medical assistance.'}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <a
                  href={EMERGENCY_SERVICE_CONFIG.nationalEmergency.telHref}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-editorial bg-emergency-red px-6 py-3 text-body font-semibold text-clinical-white hover:bg-emergency-red/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red focus-visible:ring-offset-2"
                >
                  <Phone className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'జాతీయ అత్యవసర నంబర్ 112 కు కాల్ చేయండి' : 'Call 112 (Emergency)'}
                  </span>
                </a>

                <a
                  href={EMERGENCY_SERVICE_CONFIG.generalHospitalContact.telHref}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-editorial border border-navy-brand/30 bg-clinical-white px-5 py-3 text-body font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'సాధారణ ఆసుపత్రి ఫోన్: ' : 'General Hospital Phone: '}
                    {EMERGENCY_SERVICE_CONFIG.generalHospitalContact.display}
                  </span>
                </a>

                <a
                  href={HOSPITAL_CONFIG.address.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>{dict.common.getDirections}</span>
                </a>
              </div>
            </div>

            {/* Verified Location & Contact Distinction */}
            <aside className="space-y-5 rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:p-8 lg:col-span-5">
              <div className="flex items-start gap-3">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
                <div>
                  <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                    {isTelugu ? 'ఎలైట్ హాస్పిటల్ చిరునామా' : 'Hospital Location'}
                  </h2>
                  <p className="mt-1.5 text-body-sm text-ink-secondary">
                    {HOSPITAL_CONFIG.address.formatted[locale]}
                  </p>
                </div>
              </div>

              <div className="border-t border-border-hairline pt-4">
                <div className="flex items-start gap-2.5 text-body-sm text-ink-secondary">
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <p>{EMERGENCY_SERVICE_CONFIG.generalHospitalContact.note[locale]}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 border-t border-border-hairline pt-4 text-caption text-ink-muted">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
                <p>
                  {isTelugu
                    ? 'ఈ పేజీ సమాచారం కోసం లాగిన్, OTP, చాట్‌బాట్ లేదా ఆన్‌లైన్ అపాయింట్‌మెంట్ అవసరం లేదు.'
                    : 'Emergency contact access requires no sign-in, OTP verification, chatbot prompt, or online booking.'}
                </p>
              </div>
            </aside>
          </div>
        </Container>
      </section>

      {/* 05: Clear Separation of Verified vs Unconfirmed Emergency Status */}
      <EditorialSection surface="ivory">
        <div className="space-y-6">
          <SectionHeading
            eyebrow={isTelugu ? 'సేవల ధృవీకరణ స్థితి' : 'SERVICE VERIFICATION NOTICE'}
            title={
              isTelugu
                ? 'ఆసుపత్రి పని వేళలు మరియు అత్యవసర సేవల మధ్య స్పష్టత'
                : 'Separating general hospital contact from confirmed emergency status'
            }
            subtitle={
              isTelugu
                ? 'నిర్ధారించబడని 24-గంటల అత్యవసర విభాగం లేదా అంబులెన్స్ సేవల గురించి తప్పుడు హామీలు ఇవ్వబడవు.'
                : 'General hospital listings do not confirm 24-hour dedicated emergency department hours, specialist coverage, or ambulance dispatch.'
            }
          />

          <dl className="divide-y divide-border-hairline rounded-panel border border-border-hairline bg-clinical-white">
            {verificationRows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-1 gap-2 p-5 sm:grid-cols-12 sm:gap-6 sm:px-7"
              >
                <dt className="font-heading text-body-sm font-semibold text-navy-brand sm:col-span-4">
                  {row.label}
                </dt>
                <dd className="space-y-1 sm:col-span-8">
                  <p className="text-body-sm font-semibold text-emerald-brand">{row.value}</p>
                  {row.note && <p className="text-caption text-ink-secondary">{row.note}</p>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </EditorialSection>

      {/* 06: General Information for Patients & Attendants */}
      <EditorialSection surface="white" withTopDivider>
        <ClinicalInfoFrame
          tone="ivory"
          eyebrow={isTelugu ? 'సహాయకుల మార్గదర్శి' : 'INFORMATION FOR ATTENDANTS'}
          title={
            isTelugu
              ? 'అత్యవసర విచారణల ముందు గుర్తుంచుకోవలసిన అంశాలు'
              : 'Practical steps before travelling to a hospital'
          }
        >
          <ul className="space-y-3 text-body-sm text-ink-secondary">
            <li className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
              <span>
                {isTelugu
                  ? 'తీవ్రమైన ఛాతీ నొప్పి, శ్వాస ఇబ్బంది, మూర్ఛ లేదా తీవ్రమైన గాయం వంటి ప్రాణాపాయ పరిస్థితుల్లో వెంటనే 112 కు కాల్ చేయండి.'
                  : 'For life-threatening symptoms such as severe breathing difficulty, chest discomfort, collapse, or major trauma, call 112 immediately.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
              <span>
                {isTelugu
                  ? `రోగిని ఎలైట్ హాస్పిటల్‌కు తీసుకువచ్చే ముందు అందుబాటులో ఉన్న సేవలను తెలుసుకోవడానికి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు ఫోన్ చేయండి.`
                  : `Where situation allows non-critical enquiry before transfer, call ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm current hospital readiness and ICU bed status.`}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
              <span>
                {isTelugu
                  ? 'రోగి తీసుకుంటున్న ప్రస్తుత మందుల జాబితా లేదా పాత వైద్య నివేదికలు అందుబాటులో ఉంటే వెంట తీసుకెళ్లండి.'
                  : 'Keep existing prescriptions or recent discharge notes nearby when speaking to attending clinical staff.'}
              </span>
            </li>
          </ul>
        </ClinicalInfoFrame>
      </EditorialSection>

      {/* 07: Emergency Information FAQs */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'అత్యవసర ప్రశ్నలు' : 'EMERGENCY INFORMATION FAQ'}
              title={
                isTelugu
                  ? 'అత్యవసర సహాయం మరియు సంప్రదింపు సమాచారం'
                  : 'Clear answers on urgent contact and service status'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['emg-life-threatening']}
              items={emergencyFaqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
