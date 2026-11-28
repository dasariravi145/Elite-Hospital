import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type { HospitalFactEntity } from '@/domain/admin/cms-types';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface HospitalStatisticsStripProps {
  locale?: Locale;
  includeSuppliedGoogleListing?: boolean;
  liveFacts?: ReadonlyArray<HospitalFactEntity>;
  className?: string;
}

/**
 * Displays verified/supplied Elite Hospital capacity and directory facts
 * directly from central configuration with subtle dividers and zero animated
 * counters or unverified claims.
 */
export function HospitalStatisticsStrip({
  locale = 'en',
  includeSuppliedGoogleListing = false,
  liveFacts,
  className,
}: HospitalStatisticsStripProps) {
  const isTelugu = locale === 'te';
  const factByKey = new Map((liveFacts ?? []).map((f) => [f.factKey, f]));
  const bedsFact = factByKey.get('total_hospital_beds');
  const icuFact = factByKey.get('icu_beds');

  const items: Array<{
    key: string;
    value: string;
    label: string;
    note: string;
  }> = [
    {
      key: 'beds',
      value: bedsFact
        ? bedsFact.value[locale]
        : String(HOSPITAL_CONFIG.capacity.totalHospitalBeds.value),
      label: bedsFact
        ? bedsFact.label[locale]
        : isTelugu
          ? 'ఆసుపత్రి పడకలు'
          : 'Hospital Beds',
      note:
        bedsFact?.verificationStatus === 'verified'
          ? isTelugu
            ? 'యాజమాన్యం ధృవీకరించినది'
            : 'Hospital verified'
          : isTelugu
            ? 'తాత్కాలిక సమాచారం'
            : 'Provisional capacity',
    },
    {
      key: 'icu',
      value: icuFact
        ? icuFact.value[locale]
        : String(HOSPITAL_CONFIG.capacity.icuBeds.value),
      label: icuFact
        ? icuFact.label[locale]
        : isTelugu
          ? 'ఐసీయూ పడకలు'
          : 'ICU Beds',
      note:
        icuFact?.verificationStatus === 'verified'
          ? isTelugu
            ? 'యాజమాన్యం ధృవీకరించినది'
            : 'Hospital verified'
          : isTelugu
            ? 'తాత్కాలిక సమాచారం'
            : 'Provisional ICU count',
    },
    {
      key: 'specialities',
      value: String(SPECIALITIES_REGISTRY.length),
      label: isTelugu ? 'వైద్య విభాగాలు' : 'Listed Specialities',
      note: isTelugu ? 'ఓపీడీ & శస్త్రచికిత్స' : 'Medical & surgical',
    },
    {
      key: 'opd-days',
      value: isTelugu ? 'సోమ–శని' : 'Mon–Sat',
      label: isTelugu ? 'సాధారణ ఓపీడీ' : 'General OPD',
      note: isTelugu
        ? '9:30 AM–1:30 PM · 4:00–7:30 PM (తాత్కాలికం)'
        : '9:30 AM–1:30 PM · 4:00–7:30 PM (Provisional)',
    },
  ];

  if (includeSuppliedGoogleListing) {
    items.push({
      key: 'google-listing',
      value: `${HOSPITAL_CONFIG.suppliedListings.googleRating.value}/5`,
      label: isTelugu
        ? `సూచించిన సమీక్షలు (${HOSPITAL_CONFIG.suppliedListings.googleReviewCount.value})`
        : `Supplied Listing (${HOSPITAL_CONFIG.suppliedListings.googleReviewCount.value} reviews)`,
      note: isTelugu
        ? 'స్వతంత్ర ధృవీకరణకు లోబడి ఉంటుంది'
        : 'Supplied figure · Not live feed',
    });
  }

  return (
    <section
      aria-label={isTelugu ? 'ఆసుపత్రి గణాంకాలు' : 'Hospital information summary'}
      className={cn(
        'rounded-panel border border-border-hairline bg-clinical-white',
        className,
      )}
    >
      <dl
        className={cn(
          'grid grid-cols-1 divide-y divide-border-hairline sm:grid-cols-2 sm:divide-x sm:divide-y-0',
          includeSuppliedGoogleListing ? 'lg:grid-cols-5' : 'lg:grid-cols-4',
        )}
      >
        {items.map((item) => (
          <div key={item.key} className="px-6 py-6 sm:py-7">
            <dt className="text-body-sm font-medium text-ink-secondary">{item.label}</dt>
            <dd className="mt-2 font-heading text-title-lg font-semibold tracking-tight text-emerald-brand">
              {item.value}
            </dd>
            <p className="mt-1 text-caption text-ink-muted">{item.note}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}
