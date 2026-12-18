'use client';

import { ArrowRight, BedDouble, Phone, Pill, Scan, ShieldAlert } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { VerificationBadge } from '@/components/ui/badge';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Scene 07 (Facilities Summary): Editorial hospital facilities ledger removing toy 3D
 * ward imagery from the main homepage and labelling provisional intake listings honestly.
 */
export function HospitalFacilitiesPreview() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const facilityItems = [
    {
      key: 'admission',
      icon: BedDouble,
      label: isTelugu
        ? 'ఇన్‌పేషెంట్ అడ్మిషన్ & గదుల విచారణ'
        : 'Inpatient Admission & Room Enquiry',
      detail: isTelugu
        ? 'ప్రస్తుత పడకల లభ్యత మరియు అడ్మిషన్ వివరాల కోసం రిసెప్షన్‌కు కాల్ చేయండి: 077998 10077'
        : `Confirm current bed availability and admission guidance directly with reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}`,
    },
    {
      key: 'support-desk',
      icon: Pill,
      label: isTelugu
        ? 'డయాగ్నోస్టిక్స్ & మందుల విభాగ విచారణ'
        : 'Diagnostics & Medicine Enquiry Desk',
      detail: isTelugu
        ? 'ప్రస్తుత సేవా వేళలు మరియు లభ్యత కోసం సందర్శనకు ముందు 077998 10077 లో నిర్ధారించుకోండి'
        : `Contact reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} prior to visiting to confirm available on-campus services and timings`,
    },
    {
      key: 'specialities',
      icon: Scan,
      label: isTelugu
        ? 'నిపుణుల ఓపీడీ సంప్రదింపు'
        : 'Specialist Outpatient Care',
      detail: isTelugu
        ? 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి ప్రాంగణంలో 8 ప్రధాన వైద్య విభాగాలు'
        : "8 medical and surgical departments at Reddy and Reddy's Colony, Tirupati",
    },
    {
      key: 'emergency',
      icon: ShieldAlert,
      label: isTelugu ? 'అత్యవసర సహాయ సమాచారం' : 'Urgent Assistance & Emergency Info',
      detail: isTelugu
        ? `ప్రాణాపాయ స్థితిలో 112 కు కాల్ చేయండి · సాధారణ ఆసుపత్రి ఫోన్: ${HOSPITAL_CONFIG.contact.primaryDisplay}`
        : `Call 112 in life-threatening emergencies · General contact: ${HOSPITAL_CONFIG.contact.primaryDisplay}`,
    },
  ];

  return (
    <section
      id="hospital-facilities"
      aria-labelledby="facilities-heading"
      className="border-b border-border-hairline bg-clinical-white py-10 sm:py-14 lg:py-18"
    >
      <Container>
        <EditorialReveal>
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-5 rounded-panel border border-border-hairline bg-ivory-brand p-6 sm:p-8 lg:col-span-5">
              <VerificationBadge
                status="provisional"
                provisionalLabel={dict.common.provisionalBadge}
              />
              <h3 className="font-heading text-title-md font-semibold text-navy-brand">
                {isTelugu
                  ? 'సౌకర్యాల ప్రత్యక్ష నిర్ధారణ మార్గదర్శి'
                  : 'Confirm live service hours before visiting'}
              </h3>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'నిర్ధారిత అంతర్గత ఛాయాచిత్రాలు అందుబాటులోకి వచ్చే వరకు ప్రాంగణ సేవల వివరాలు పారదర్శక సూచనగా మాత్రమే చూపబడ్డాయి. ప్రస్తుత సేవా వేళల కోసం దయచేసి రిసెప్షన్‌కు కాల్ చేయండి.'
                  : 'Supplied facility items are displayed clearly as provisional listings rather than guaranteed round-the-clock live service feeds. Please confirm current hours with Tirupati reception directly.'}
              </p>
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep"
              >
                <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
              </a>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-7">
              <SectionHeading
                headingId="facilities-heading"
                eyebrow={HOMEPAGE_COPY.facilities.eyebrow[locale]}
                title={HOMEPAGE_COPY.facilities.heading[locale]}
                subtitle={HOMEPAGE_COPY.facilities.subtitle[locale]}
              />

              <ul className="divide-y divide-border-hairline border-y border-border-hairline">
                {facilityItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.key} className="flex items-start gap-3.5 py-3.5">
                      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-heading text-body font-semibold text-navy-brand">
                          {item.label}
                        </p>
                        <p className="text-body-sm text-ink-secondary">{item.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-1">
                <NavigationAction
                  routeKey="facilities"
                  href="/facilities"
                  label={
                    isTelugu
                      ? 'ఆసుపత్రి సౌకర్యాలను చూడండి'
                      : 'Explore Hospital Facilities'
                  }
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  <span>
                    {isTelugu
                      ? 'ఆసుపత్రి సౌకర్యాలను చూడండి'
                      : 'Explore Hospital Facilities'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </NavigationAction>
              </div>
            </div>
          </div>
        </EditorialReveal>
      </Container>
    </section>
  );
}
