'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Phone, Search, ShieldAlert, UserSearch } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { DOCTOR_DIRECTORY_FAQS } from '@/content/consultants';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { SPECIALITIES_REGISTRY, getSpecialityBySlug } from '@/content/specialities';
import { getConsultantLanguageLabel } from '@/features/consultants/consultant-publication-policy';
import {
  filterConsultants,
  getAvailableConsultantFilterMetadata,
  sortConsultants,
} from '@/features/consultants/consultant-search';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import type {
  ConsultantLanguageCode,
  ConsultantPublicDTO,
  ConsultantScheduleRule,
  ConsultantSortOption,
  ConsultationType,
  OpdOperatingWeekday,
} from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { ConsultantDirectoryCard } from '@/components/doctors/consultant-directory-card';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { OpdScheduleBlock } from '@/components/medical/opd-schedule-block';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SearchField } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';

const WEEKDAY_LABELS: Record<OpdOperatingWeekday, { en: string; te: string }> = {
  1: { en: 'Monday', te: 'సోమవారం' },
  2: { en: 'Tuesday', te: 'మంగళవారం' },
  3: { en: 'Wednesday', te: 'బుధవారం' },
  4: { en: 'Thursday', te: 'గురువారం' },
  5: { en: 'Friday', te: 'శుక్రవారం' },
  6: { en: 'Saturday', te: 'శనివారం' },
};

export interface DoctorsDirectoryViewProps {
  initialConsultants: ReadonlyArray<ConsultantPublicDTO>;
  scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
}

export function DoctorsDirectoryView({
  initialConsultants,
  scheduleRules,
}: DoctorsDirectoryViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialities, setSelectedSpecialities] = useState<SpecialitySlug[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<ConsultantLanguageCode | 'all'>(
    'all',
  );
  const [selectedConsultationType, setSelectedConsultationType] = useState<
    ConsultationType | 'all'
  >('all');
  const [selectedDay, setSelectedDay] = useState<OpdOperatingWeekday | 'all'>('all');
  const [selectedDesignation, setSelectedDesignation] = useState<string>('all');
  const [sortOption, setSortOption] = useState<ConsultantSortOption>('display_order');

  const teamAsset = getImageAssetById('img-hospital-team');
  const hasAuthenticTeamPhoto = Boolean(teamAsset && isImageAssetRenderable(teamAsset));

  const availableMeta = useMemo(
    () => getAvailableConsultantFilterMetadata(initialConsultants, scheduleRules),
    [initialConsultants, scheduleRules],
  );

  const filteredConsultants = useMemo(() => {
    const filtered = filterConsultants(
      initialConsultants,
      {
        query: searchQuery,
        specialitySlugs: selectedSpecialities,
        language: selectedLanguage,
        consultationType: selectedConsultationType,
        preferredDay: selectedDay,
        designation: selectedDesignation,
      },
      scheduleRules,
    );
    return sortConsultants(filtered, sortOption);
  }, [
    initialConsultants,
    searchQuery,
    selectedSpecialities,
    selectedLanguage,
    selectedConsultationType,
    selectedDay,
    selectedDesignation,
    sortOption,
    scheduleRules,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedSpecialities.length > 0 ||
    selectedLanguage !== 'all' ||
    selectedConsultationType !== 'all' ||
    selectedDay !== 'all' ||
    selectedDesignation !== 'all';

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedSpecialities([]);
    setSelectedLanguage('all');
    setSelectedConsultationType('all');
    setSelectedDay('all');
    setSelectedDesignation('all');
    setSortOption('display_order');
  };

  const toggleSpeciality = (slug: SpecialitySlug) => {
    setSelectedSpecialities((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const specialityCountMap = useMemo(() => {
    const counts = new Map<SpecialitySlug, number>();
    for (const spec of SPECIALITIES_REGISTRY) {
      counts.set(spec.slug, 0);
    }
    for (const doc of initialConsultants) {
      counts.set(
        doc.primarySpecialitySlug,
        (counts.get(doc.primarySpecialitySlug) ?? 0) + 1,
      );
      for (const extraSlug of doc.additionalSpecialitySlugs) {
        counts.set(extraSlug, (counts.get(extraSlug) ?? 0) + 1);
      }
    }
    return counts;
  }, [initialConsultants]);

  const resultAnnouncement =
    initialConsultants.length === 0
      ? isTelugu
        ? 'ప్రస్తుత వైద్యుల వేళల కోసం రిసెప్షన్‌కు కాల్ చేయండి'
        : 'Consultant profiles await verification — call reception for current OPD timings'
      : isTelugu
        ? `${initialConsultants.length} మందిలో ${filteredConsultants.length} మంది వైద్య నిపుణులు చూపబడుతున్నారు`
        : `Showing ${filteredConsultants.length} of ${initialConsultants.length} verified consultants`;

  const selectedSingleSpeciality =
    selectedSpecialities.length === 1 && selectedSpecialities[0]
      ? getSpecialityBySlug(selectedSpecialities[0])
      : undefined;

  return (
    <>
      {/* 01: Typography-Led Editorial Hero */}
      <section
        aria-labelledby="doctors-hero-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.doctors.findDoctor,
                href: '/doctors',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className="lg:col-span-7">
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>{dict.doctors.ourConsultants}</span>
                </div>

                <h1
                  id="doctors-hero-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'మీ వైద్య సంరక్షణ వెనుక ఉన్న నిపుణులు.'
                    : 'Meet the people behind your care.'}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'వైద్య విభాగం ఆధారంగా ధృవీకరించబడిన వైద్య నిపుణుల ప్రొఫైల్‌లను చూడండి, లేదా అందుబాటులో ఉన్న సమయాల కోసం మా రిసెప్షన్ బృందంతో మాట్లాడండి.'
                    : 'Explore verified consultant profiles by medical speciality, or speak to our reception team for information about doctor availability and consultation timings.'}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <a
                    href="#consultants-directory-section"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep"
                  >
                    <UserSearch className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {isTelugu ? 'వైద్య నిపుణులను చూడండి' : 'Find a Consultant'}
                    </span>
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>
                      {dict.common.speakToTeam}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>
                </div>
              </div>
            </EditorialReveal>

            <div className="lg:col-span-5">
              {hasAuthenticTeamPhoto && teamAsset ? (
                <MedicalImage
                  asset={teamAsset}
                  locale={locale}
                  priority
                  sizes="(max-width: 1024px) 100vw, 40vw"
                />
              ) : (
                <aside className="rounded-panel border border-border-hairline bg-clinical-white p-7 shadow-editorial">
                  <SignatureEditorialLine width="sm" />
                  <p className="mt-4 text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
                    {isTelugu ? 'ఎలైట్ హాస్పిటల్ · తిరుపతి' : 'ELITE HOSPITAL · TIRUPATI'}
                  </p>
                  <h2 className="mt-2 font-heading text-title-md font-semibold text-navy-brand">
                    {isTelugu
                      ? '8 వైద్య విభాగాలు మరియు వ్యక్తిగత రిసెప్షన్ సహాయం'
                      : 'Eight Medical Departments. Direct Reception Support.'}
                  </h2>
                  <p className="mt-2.5 text-body-sm text-ink-secondary">
                    {isTelugu
                      ? 'ధృవీకరించబడిన వైద్యుల అర్హతలు మరియు రిజిస్ట్రేషన్ వివరాలు మాత్రమే పబ్లిక్ ప్రొఫైల్‌లలో ప్రచురించబడతాయి.'
                      : 'Only verified hospital consultants with confirmed qualifications and approved OPD details are published in this directory.'}
                  </p>
                  <div className="mt-5 border-t border-border-hairline pt-4">
                    <Link
                      href="/specialities"
                      className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand hover:underline"
                    >
                      <span>{dict.navigation.viewAllSpecialities}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </aside>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* 02–05: Search, Speciality Navigation, Conditional Filters & Consultant Directory */}
      <EditorialSection id="consultants-directory-section" surface="white">
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <SectionHeading
                eyebrow={isTelugu ? 'వైద్యుల శోధన & విభాగాలు' : 'CONSULTANT DIRECTORY'}
                title={
                  isTelugu
                    ? 'విభాగం లేదా పేరు ద్వారా వైద్యులను వెతకండి'
                    : 'Browse by medical speciality or search'
                }
              />
            </div>

            <div className="lg:col-span-6">
              <SearchField
                label={
                  isTelugu
                    ? 'పేరు, విభాగం లేదా అర్హతతో వెతకండి'
                    : 'Search by Name, Speciality, Qualification or Language'
                }
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder={
                  isTelugu
                    ? 'ఉదా: Orthopaedics, General Medicine, తెలుగు…'
                    : 'Search Orthopaedics, MBBS, English, Telugu…'
                }
                resultCountMessage={resultAnnouncement}
              />
            </div>
          </div>

          {/* Speciality Filter Bar supporting All / Single / Multi-selection */}
          <div className="space-y-3 border-y border-border-hairline py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-caption font-semibold uppercase tracking-[0.1em] text-ink-muted">
                {dict.doctors.medicalSpeciality}
              </p>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex min-h-[36px] items-center rounded-editorial px-3 py-1 text-caption font-semibold text-emerald-brand hover:bg-sage-brand/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  {dict.doctors.clearFilters}
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label={isTelugu ? 'వైద్య విభాగాల ఫిల్టర్లు' : 'Filter by medical speciality'}
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                aria-pressed={selectedSpecialities.length === 0}
                onClick={() => setSelectedSpecialities([])}
                className={cn(
                  'inline-flex min-h-[44px] items-center gap-2 rounded-pill border px-4 py-2 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                  selectedSpecialities.length === 0
                    ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                    : 'border-border-hairline bg-ivory-elevated text-navy-brand hover:border-emerald-brand hover:text-emerald-brand',
                )}
              >
                <span>{isTelugu ? 'అన్ని విభాగాలు' : 'All Specialities'}</span>
                {initialConsultants.length > 0 && (
                  <span className="text-caption opacity-85">
                    {`(${initialConsultants.length})`}
                  </span>
                )}
              </button>

              {SPECIALITIES_REGISTRY.map((spec) => {
                const isSelected = selectedSpecialities.includes(spec.slug);
                const count = specialityCountMap.get(spec.slug) ?? 0;

                return (
                  <button
                    key={spec.slug}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleSpeciality(spec.slug)}
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-2 rounded-pill border px-4 py-2 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                      isSelected
                        ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                        : 'border-border-hairline bg-clinical-white text-navy-brand hover:border-emerald-brand hover:text-emerald-brand',
                    )}
                  >
                    <span>{spec.name[locale]}</span>
                    {initialConsultants.length > 0 && (
                      <span className="text-caption opacity-85">
                        {`(${count})`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Conditional Advanced Filters & Transparent Sort ONLY when approved records support them */}
            {(availableMeta.hasMeaningfulAdvancedFilters ||
              initialConsultants.length > 1) && (
              <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                {availableMeta.languages.length > 1 && (
                  <div>
                    <label
                      htmlFor="doc-filter-language"
                      className="mb-1 block text-caption font-semibold text-navy-brand"
                    >
                      {dict.doctors.languagesSpoken}
                    </label>
                    <Select
                      id="doc-filter-language"
                      value={selectedLanguage}
                      onChange={(e) =>
                        setSelectedLanguage(
                          e.target.value as ConsultantLanguageCode | 'all',
                        )
                      }
                      options={[
                        {
                          value: 'all',
                          label: isTelugu ? 'అన్ని భాషలు' : 'All approved languages',
                        },
                        ...availableMeta.languages.map((lang) => ({
                          value: lang,
                          label: getConsultantLanguageLabel(lang, locale),
                        })),
                      ]}
                    />
                  </div>
                )}

                {availableMeta.consultationTypes.length > 1 && (
                  <div>
                    <label
                      htmlFor="doc-filter-type"
                      className="mb-1 block text-caption font-semibold text-navy-brand"
                    >
                      {isTelugu ? 'సంప్రదింపు రకం' : 'Consultation Type'}
                    </label>
                    <Select
                      id="doc-filter-type"
                      value={selectedConsultationType}
                      onChange={(e) =>
                        setSelectedConsultationType(
                          e.target.value as ConsultationType | 'all',
                        )
                      }
                      options={[
                        {
                          value: 'all',
                          label: isTelugu ? 'అన్ని రకాలు' : 'All consultation types',
                        },
                        ...availableMeta.consultationTypes.map((type) => ({
                          value: type,
                          label:
                            type === 'in_person'
                              ? 'In-person'
                              : type === 'follow_up'
                                ? 'Follow-up'
                                : 'Online',
                        })),
                      ]}
                    />
                  </div>
                )}

                {availableMeta.operatingDays.length > 0 && (
                  <div>
                    <label
                      htmlFor="doc-filter-day"
                      className="mb-1 block text-caption font-semibold text-navy-brand"
                    >
                      {isTelugu ? 'సందర్శన రోజు' : 'Preferred Consultation Day'}
                    </label>
                    <Select
                      id="doc-filter-day"
                      value={String(selectedDay)}
                      onChange={(e) =>
                        setSelectedDay(
                          e.target.value === 'all'
                            ? 'all'
                            : (Number(e.target.value) as OpdOperatingWeekday),
                        )
                      }
                      options={[
                        {
                          value: 'all',
                          label: isTelugu ? 'ఏ రోజైనా' : 'Any approved OPD day',
                        },
                        ...availableMeta.operatingDays.map((day) => ({
                          value: String(day),
                          label: WEEKDAY_LABELS[day][locale],
                        })),
                      ]}
                    />
                  </div>
                )}

                {initialConsultants.length > 1 && (
                  <div>
                    <label
                      htmlFor="doc-sort-order"
                      className="mb-1 block text-caption font-semibold text-navy-brand"
                    >
                      {isTelugu ? 'క్రమం' : 'Sort Directory'}
                    </label>
                    <Select
                      id="doc-sort-order"
                      value={sortOption}
                      onChange={(e) =>
                        setSortOption(e.target.value as ConsultantSortOption)
                      }
                      options={[
                        {
                          value: 'display_order',
                          label: isTelugu
                            ? 'ఆసుపత్రి విభాగ క్రమం'
                            : 'Hospital Directory Order',
                        },
                        {
                          value: 'name_asc',
                          label: isTelugu ? 'పేరు (A–Z)' : 'Consultant Name (A–Z)',
                        },
                        {
                          value: 'name_desc',
                          label: isTelugu ? 'పేరు (Z–A)' : 'Consultant Name (Z–A)',
                        },
                      ]}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Consultant Results Grid vs Honest Reception / Verification Empty States */}
          {initialConsultants.length === 0 ? (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-8 rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:p-10 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-6">
                  <SignatureEditorialLine width="sm" />
                  <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                    {selectedSingleSpeciality
                      ? isTelugu
                        ? `${selectedSingleSpeciality.name.te} — రిసెప్షన్ సహాయం`
                        : `${selectedSingleSpeciality.name.en} — confirm consultant timings with reception`
                      : isTelugu
                        ? 'సరైన వైద్య నిపుణులను కనుగొనడంలో మేము సహాయం చేస్తాము.'
                        : 'Let us help you find the right consultant.'}
                  </h2>

                  <p className="text-body text-ink-secondary">
                    {selectedSingleSpeciality
                      ? isTelugu
                        ? `${selectedSingleSpeciality.name.te} విభాగం కోసం ధృవీకరించబడిన వైద్యుల సమయాలు మరియు అందుబాటును తెలుసుకోవడానికి మా రిసెప్షన్‌కు కాల్ చేయండి.`
                        : `Verified public consultant cards for ${selectedSingleSpeciality.name.en} await hospital management publication approval. Our reception team can confirm active specialists and daily OPD timings directly.`
                      : isTelugu
                        ? 'ప్రస్తుత వైద్య నిపుణుల పేర్లు, అందుబాటు మరియు సంప్రదింపు సమయాల కోసం దయచేసి ఎలైట్ హాస్పిటల్ రిసెప్షన్ బృందంతో మాట్లాడండి.'
                        : 'For current consultant names, availability and consultation timings, please speak to the Elite Hospital reception team.'}
                  </p>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <a
                      href={HOSPITAL_CONFIG.contact.telHref}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                    >
                      <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                      <span>
                        {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                      </span>
                    </a>

                    <Link
                      href={
                        selectedSingleSpeciality
                          ? `/specialities/${selectedSingleSpeciality.slug}`
                          : '/specialities'
                      }
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                    >
                      <span>
                        {selectedSingleSpeciality
                          ? isTelugu
                            ? `${selectedSingleSpeciality.name.te} వివరాలు`
                            : `View ${selectedSingleSpeciality.name.en}`
                          : isTelugu
                            ? 'వైద్య విభాగాలను చూడండి'
                            : 'Explore Specialities'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <p className="mb-3 text-caption font-semibold uppercase tracking-[0.1em] text-ink-muted">
                    {isTelugu
                      ? 'విభాగం ద్వారా సంప్రదింపు వివరాలు'
                      : 'Browse Verified Specialities'}
                  </p>
                  <ul className="grid grid-cols-1 gap-x-6 border-y border-border-hairline bg-clinical-white px-4 sm:grid-cols-2">
                    {SPECIALITIES_REGISTRY.map((spec) => (
                      <li
                        key={spec.slug}
                        className="border-b border-border-hairline/70 last:border-b-0"
                      >
                        <Link
                          href={`/specialities/${spec.slug}`}
                          className="group flex min-h-[52px] items-center justify-between gap-3 py-3 text-body-sm font-semibold text-navy-brand hover:text-emerald-brand"
                        >
                          <span className="flex items-center gap-2.5">
                            <SpecialityIcon
                              slug={spec.slug}
                              className="h-4 w-4 text-emerald-brand"
                            />
                            <span>{spec.name[locale]}</span>
                          </span>
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-emerald-brand"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : filteredConsultants.length === 0 ? (
            <EmptyState
              title={
                selectedSingleSpeciality
                  ? isTelugu
                    ? `${selectedSingleSpeciality.name.te} కోసం ప్రస్తుత ప్రొఫైల్‌లు కనిపించలేదు`
                    : `No matching published profiles for ${selectedSingleSpeciality.name.en}`
                  : dict.doctors.noResults
              }
              description={
                isTelugu
                  ? 'దయచేసి ఫిల్టర్లను తొలగించండి లేదా ఈ విభాగంలో వైద్యుల అందుబాటు కోసం 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.'
                  : `Try clearing filters or call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} for specialist timings in this department.`
              }
              action={
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    leftIcon={<Search className="h-4 w-4" />}
                    onClick={clearAllFilters}
                  >
                    {dict.doctors.clearFilters}
                  </Button>
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                  </a>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredConsultants.map((consultant) => (
                <ConsultantDirectoryCard
                  key={consultant.id}
                  consultant={consultant}
                  locale={locale}
                />
              ))}
            </div>
          )}
        </div>
      </EditorialSection>

      {/* 06 & 07 & 08: Assistance Choosing a Doctor & General OPD Timings */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-6">
            <ClinicalInfoFrame
              tone="white"
              eyebrow={isTelugu ? 'రోగుల మార్గదర్శనం' : 'PATIENT ASSISTANCE'}
              title={
                isTelugu
                  ? 'ఎవరిని సంప్రదించాలో ఖచ్చితంగా తెలియదా?'
                  : 'Not sure whom to consult?'
              }
            >
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'మీ అవసరానికి తగిన వైద్య విభాగాన్ని తెలుసుకోవడానికి లేదా వైద్యుల అందుబాటు సమయాలను నిర్ధారించుకోవడానికి మా రిసెప్షన్ బృందం మీకు సహాయం చేస్తుంది.'
                  : 'If you need help identifying the appropriate department or confirming consultant availability, our reception team can assist you with hospital consultation information.'}
              </p>

              <p className="mt-3 flex items-start gap-2 text-caption text-ink-muted">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
                  aria-hidden="true"
                />
                <span>
                  {isTelugu
                    ? 'దయచేసి ఈ డైరెక్టరీలో వ్యక్తిగత వ్యాధి లక్షణాలను నమోదు చేయవద్దు; AI సూచనలు వైద్య నిర్ధారణకు ప్రత్యామ్నాయం కాదు.'
                    : 'This directory does not collect personal symptoms or diagnose conditions; reception guidance supports scheduling only.'}
                </span>
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/specialities"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <span>{isTelugu ? 'వైద్య విభాగాలు' : 'Explore Specialities'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>
                    {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                  </span>
                </a>
              </div>
            </ClinicalInfoFrame>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <OpdScheduleBlock locale={locale} />
            <p className="px-1 text-caption text-ink-muted">
              {isTelugu
                ? 'గమనిక: ప్రతి వైద్యుని వ్యక్తిగత ఓపీడీ వేళలు మారవచ్చు. సందర్శనకు ముందు దయచేసి అందుబాటును నిర్ధారించుకోండి.'
                : 'Individual consultant timings may vary. Please confirm availability before your visit.'}
            </p>
          </div>
        </div>
      </EditorialSection>

      {/* 09: Doctor Directory FAQ */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'CONSULTATION FAQ'}
              title={
                isTelugu
                  ? 'వైద్యుల సంప్రదింపు & వేళల గురించి ప్రశ్నలు'
                  : 'Questions about doctors and consultations'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['doc-find']}
              items={DOCTOR_DIRECTORY_FAQS.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 10: Hospital Contact & Consultation CTA */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="lg:col-span-5">
            <ConsultationCta variant="contextual" />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
