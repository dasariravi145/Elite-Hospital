'use client';

import { ArrowRight, ClipboardList, FileText, Phone, ReceiptText, Users } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalImage } from '@/components/medical/medical-image';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 12: Calm insurance and hospital admission assistance section.
 * Provides clear reception pathways without fabricating accepted insurers,
 * cashless partnerships, government schemes, or room charges.
 */
export function PatientSupportSection() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const supportAsset = getImageAssetById('img-patient-guide-assistance');
  const hasSupportImage = Boolean(supportAsset && isImageAssetRenderable(supportAsset));

  const pathways = [
    {
      key: 'admission',
      routeKey: 'admission',
      href: '/admission',
      icon: ClipboardList,
      title: isTelugu ? 'అడ్మిషన్ విచారణలు' : 'Admission Enquiries',
      description: isTelugu
        ? 'ప్రణాళికాబద్ధమైన ఇన్‌పేషెంట్ అడ్మిషన్ విధానం గురించి రిసెప్షన్‌లో తెలుసుకోండి.'
        : 'Confirm documentation and inpatient admission steps with reception.',
    },
    {
      key: 'insurance',
      routeKey: 'insurance',
      href: '/insurance',
      icon: ReceiptText,
      title: isTelugu ? 'ఇన్సూరెన్స్ & బిల్లింగ్' : 'Insurance Enquiries',
      description: isTelugu
        ? 'ఆసుపత్రిలో చేరే ముందు బిల్లింగ్ & ఇన్సూరెన్స్ పత్రాల వివరాలు తెలుసుకోండి.'
        : 'Check confirmed billing and insurance desk requirements prior to arrival.',
    },
    {
      key: 'visitor-info',
      routeKey: 'patientGuide',
      href: '/patient-guide',
      icon: Users,
      title: isTelugu ? 'రోగులు & సహాయకుల సమాచారం' : 'Patient and Visitor Information',
      description: isTelugu
        ? 'ఓపీడీ నమోదు మరియు రోగుల సహాయకుల కోసం మార్గదర్శకాలు.'
        : 'Guidance for patients and attendants visiting our Tirupati campus.',
    },
    {
      key: 'contact',
      routeKey: 'contact',
      href: '/contact',
      icon: FileText,
      title: isTelugu ? 'ఆసుపత్రి సంప్రదింపు' : 'Hospital Contact',
      description: isTelugu
        ? 'ముందస్తు సమాచారం మరియు చిరునామా కోసం రిసెప్షన్‌ను సంప్రదించండి.'
        : 'Reach our front desk for arrival and enquiry coordination.',
    },
  ];

  return (
    <section
      id="patient-support"
      aria-labelledby="patient-support-heading"
      className="border-b border-border-hairline bg-clinical-white py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              headingId="patient-support-heading"
              eyebrow={HOMEPAGE_COPY.support.eyebrow[locale]}
              title={HOMEPAGE_COPY.support.heading[locale]}
              subtitle={HOMEPAGE_COPY.support.subtitle[locale]}
            />

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
              >
                <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>
                  {dict.common.speakToTeam}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                </span>
              </a>

              <NavigationAction
                routeKey="appointmentStatus"
                href="/appointments/status"
                label={isTelugu ? 'అపాయింట్మెంట్ స్థితిని తెలుసుకోండి' : 'Track Appointment'}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <span>
                  {isTelugu ? 'అపాయింట్మెంట్ స్థితిని తెలుసుకోండి' : 'Check Appointment Status'}
                </span>
                <ArrowRight className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              </NavigationAction>
            </div>

            {hasSupportImage && supportAsset && (
              <div className="mt-7">
                <MedicalImage
                  asset={supportAsset}
                  locale={locale}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <ul className="grid grid-cols-1 gap-x-8 border-t border-border-hairline sm:grid-cols-2">
              {pathways.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.key} className="border-b border-border-hairline py-5">
                    <NavigationAction
                      routeKey={item.routeKey}
                      href={item.href}
                      label={item.title}
                      className="group block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <ArrowRight
                          className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-3 block font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-body-sm text-ink-secondary">
                        {item.description}
                      </span>
                    </NavigationAction>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
