'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  EyeOff,
  Lock,
  MapPin,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import {
  ARCHITECTURAL_EVIDENCE_ZONES,
  UNKNOWN_ARCHITECTURAL_AREAS,
} from '../data/architectural-evidence';
import {
  NON_INTERACTIVE_SAFEGUARDS,
  SIGNAGE_REFERENCED_SERVICE_LABELS,
} from '../data/interactions';
import type { ArchitecturalZoneId } from '../types';

const ZONE_PREVIEW_IMAGE_MAP: Record<ArchitecturalZoneId, string> = {
  'front-exterior-facade': '/images/architectural-preview/exterior-facade.webp',
  'main-signage-and-awning': '/images/architectural-preview/exterior-facade.webp',
  'entrance-steps-and-porch': '/images/architectural-preview/entrance-porch.webp',
  'lower-level-passage': '/images/architectural-preview/lower-passage.webp',
  'waiting-corridor': '/images/architectural-preview/waiting-corridor.webp',
  'patient-ward-icu': '/images/architectural-preview/patient-ward.webp',
};

export interface VirtualTourFallbackProps {
  readonly activeZoneId: ArchitecturalZoneId;
  readonly onSelectZone: (zoneId: ArchitecturalZoneId) => void;
  readonly onRetry3d?: () => void;
  readonly reason?: 'webgl-unavailable' | 'reduced-motion' | 'manual' | 'error' | '3d-active';
}

const CONFIDENCE_LABEL: Record<string, { en: string; te: string }> = {
  high: { en: 'High Evidence', te: 'అధిక ఆధారం' },
  'medium-high': { en: 'Medium-High Evidence', te: 'మధ్యస్థ-అధిక ఆధారం' },
  medium: { en: 'Medium Evidence', te: 'మధ్యస్థ ఆధారం' },
  low: { en: 'Low Evidence', te: 'తక్కువ ఆధారం' },
  unknown: { en: 'Unknown', te: 'తెలియదు' },
};

/**
 * Accessible non-3D fallback displaying verified architectural summaries and
 * explicit UNKNOWN area boundaries without exposing privacy-sensitive raw photos.
 */
export function VirtualTourFallback({
  activeZoneId,
  onSelectZone,
  onRetry3d,
  reason = 'manual',
}: VirtualTourFallbackProps) {
  const { locale } = useLanguage();
  const activeZone =
    ARCHITECTURAL_EVIDENCE_ZONES.find((z) => z.id === activeZoneId) ??
    ARCHITECTURAL_EVIDENCE_ZONES[0]!;

  const bannerMessage =
    reason === 'webgl-unavailable'
      ? locale === 'te'
        ? 'ఈ పరికరంలో WebGL అందుబాటులో లేదు — ఆమోదించబడిన 2D ఆర్కిటెక్చరల్ సూచన వీక్షణ చూపబడుతోంది.'
        : 'WebGL is unavailable on this device — displaying the accessible 2D architectural reference guide.'
      : reason === 'error'
        ? locale === 'te'
          ? '3D వ్యూయర్ లోడ్ చేయలేకపోయాము — 2D ఆర్కిటెక్చరల్ సూచన వీక్షణ చూపబడుతోంది.'
          : 'The 3D viewer encountered a graphics error — displaying the accessible 2D architectural reference guide.'
        : reason === 'reduced-motion'
          ? locale === 'te'
            ? 'తగ్గించిన కదలిక ప్రాధాన్యత గుర్తించబడింది — స్థిర ఆర్కిటెక్చరల్ గైడ్ చూపబడుతోంది.'
            : 'Reduced-motion preference detected — displaying the calm static architectural reference guide.'
          : reason === '3d-active'
            ? locale === 'te'
              ? 'ఇంటరాక్టివ్ 3D ఆసుపత్రి వీక్షణ యాక్టివ్‌లో ఉంది — క్రింది విభాగాలను ఎంచుకుని కెమెరాను మార్చండి.'
              : 'Interactive 3D hospital view active — select any verified zone below to focus the scene or inspect architectural evidence.'
            : locale === 'te'
              ? 'ఆమోదించబడిన 2D ఆర్కిటెక్చరల్ సూచన వీక్షణ.'
              : 'Accessible 2D architectural reference view active.';

  return (
    <div className="space-y-6">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-hairline bg-sage-brand/70 p-4 text-body-sm text-navy-brand"
      >
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
          <p>{bannerMessage}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onRetry3d && (
            <button
              type="button"
              onClick={onRetry3d}
              className="min-h-[40px] rounded-editorial bg-emerald-brand px-3.5 py-1.5 text-caption font-semibold text-clinical-white transition-colors hover:bg-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              {locale === 'te' ? '3D వీక్షణను మళ్లీ ప్రయత్నించండి' : 'Retry 3D View'}
            </button>
          )}
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial border border-emerald-brand/35 bg-clinical-white px-3 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'te' ? 'వెబ్‌సైట్‌కు తిరిగి' : 'Return to Website'}</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <nav
          aria-label={locale === 'te' ? 'ఆసుపత్రి విభాగాలు' : 'Verified architectural zones'}
          className="space-y-2 lg:col-span-4"
        >
          {ARCHITECTURAL_EVIDENCE_ZONES.map((zone) => {
            const isSelected = zone.id === activeZone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(zone.id)}
                aria-current={isSelected ? 'true' : undefined}
                className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-editorial border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand ${
                  isSelected
                    ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                    : 'border-border-hairline bg-clinical-white text-navy-brand hover:border-emerald-brand'
                }`}
              >
                <span className="min-w-0">
                  <span className="block font-heading text-body-sm font-semibold">
                    {zone.title[locale]}
                  </span>
                  <span
                    className={`mt-0.5 block text-[11px] font-normal ${
                      isSelected ? 'text-clinical-white/85' : 'text-ink-muted'
                    }`}
                  >
                    {locale === 'te'
                      ? 'ఫోటో ఆధారిత పాక్షిక నమూనా · పూర్తి ప్లాన్ కాదు'
                      : 'Photograph-based partial reconstruction · Not a full floor plan'}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-pill px-2.5 py-0.5 text-caption font-medium ${
                    isSelected
                      ? 'bg-clinical-white/15 text-clinical-white'
                      : 'bg-ivory-elevated text-gold-ink'
                  }`}
                >
                  {CONFIDENCE_LABEL[zone.confidence]?.[locale] ?? zone.confidence}
                </span>
              </button>
            );
          })}
        </nav>

        <article className="space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
              <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                {activeZone.title[locale]}
              </h2>
            </div>
            <span className="rounded-pill bg-sage-brand px-3 py-1 text-caption font-semibold text-emerald-brand">
              {CONFIDENCE_LABEL[activeZone.confidence]?.[locale]}
            </span>
          </div>

          <p className="text-body text-ink-secondary">{activeZone.summary[locale]}</p>

          {reason !== '3d-active' && (
            <figure className="overflow-hidden rounded-editorial border border-border-hairline bg-ivory-brand">
              <div className="relative aspect-[16/9] w-full bg-surface-muted">
                <Image
                  src={ZONE_PREVIEW_IMAGE_MAP[activeZone.id]}
                  alt={activeZone.title[locale]}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="border-t border-border-hairline bg-ivory-elevated px-3.5 py-2 text-[11px] text-ink-secondary">
                {locale === 'te'
                  ? 'స్థిర 3D నిర్మాణ దృశ్య నమూనా (ఇంటరాక్టివ్ WebGL లేదా వీడియో కాదు)'
                  : 'Static Architectural 3D Reconstruction Preview · Fallback illustration (Not live interactive WebGL or pre-rendered video)'}
              </figcaption>
            </figure>
          )}

          <div>
            <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
              {locale === 'te' ? 'ధృవీకరించబడిన అంశాలు' : 'Photographically Verified Features'}
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-body-sm text-ink-secondary">
              {activeZone.verifiedFeatures.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          {activeZone.unknownElements.length > 0 && (
            <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
              <div className="flex items-center gap-2 text-body-sm font-semibold text-navy-brand">
                <EyeOff className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                <span>
                  {locale === 'te'
                    ? 'ఆధారాలు లేని / మోడల్ చేయని భాగాలు (UNKNOWN)'
                    : 'Unphotographed / Excluded Elements (UNKNOWN)'}
                </span>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-ink-secondary">
                {activeZone.unknownElements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-border-hairline pt-4 text-caption text-ink-muted">
            <MapPin className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
            <span>{HOSPITAL_CONFIG.address.formatted[locale]}</span>
          </div>
        </article>
      </div>

      <section
        aria-label={
          locale === 'te'
            ? 'విభాగాల సమాచారం మరియు రిసెప్షన్ అంచనా'
            : 'Department reference & reception assessment'
        }
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <div className="flex items-center gap-2 font-heading text-title-sm font-semibold text-navy-brand">
            <Stethoscope className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
            <h2>
              {locale === 'te'
                ? 'వెబ్‌సైట్ విభాగాలు vs ఫోటో సైనేజీ'
                : 'Website Specialities vs Photographed Signage'}
            </h2>
          </div>

          <div>
            <p className="text-caption font-semibold uppercase tracking-[0.06em] text-emerald-brand">
              {locale === 'te'
                ? 'వెబ్‌సైట్‌లో నమోదు చేసిన వైద్య విభాగాలు'
                : 'Website-Listed Specialities (No 3D Clinic Rooms Modelled)'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SPECIALITIES_REGISTRY.map((spec) => (
                <span
                  key={spec.slug}
                  className="rounded-pill border border-border-hairline bg-ivory-brand px-2.5 py-1 text-caption font-medium text-navy-brand"
                >
                  {spec.name[locale]}
                </span>
              ))}
            </div>
          </div>

          <div className="border-t border-border-hairline pt-3">
            <p className="text-caption font-semibold uppercase tracking-[0.06em] text-gold-ink">
              {locale === 'te'
                ? 'ఫోటోలో కనిపించే సూచిక బోర్డులు (100732 / 100412)'
                : 'Photographed Fascia Signage Labels Only (Not Room Proof)'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SIGNAGE_REFERENCED_SERVICE_LABELS.map((label) => (
                <span
                  key={label}
                  className="rounded-pill bg-ivory-elevated px-2.5 py-1 text-caption text-ink-secondary"
                >
                  {label}
                </span>
              ))}
            </div>
            <p className="mt-2 text-caption text-ink-muted">
              {locale === 'te'
                ? 'ఫోటోలలోని సైనేజీ లోపలి గదులు లేదా 24/7 సేవలను స్వతంత్రంగా ధృవీకరించదు.'
                : 'Signage reflects photographed labels only and does not independently confirm 24-hour service operation or provide open department rooms.'}
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <div className="flex items-center gap-2 font-heading text-title-sm font-semibold text-navy-brand">
            <Lock className="h-4 w-4 text-gold-ink" aria-hidden="true" />
            <h2>
              {locale === 'te'
                ? 'రిసెప్షన్ అంచనా మరియు లాక్ చేసిన భాగాలు'
                : 'Reception Assessment & Non-Interactive Boundaries'}
            </h2>
          </div>
          <div className="space-y-2.5">
            {NON_INTERACTIVE_SAFEGUARDS.map((item) => (
              <div
                key={item.id}
                className="rounded-editorial border border-border-hairline bg-ivory-brand p-3"
              >
                <p className="text-body-sm font-semibold text-navy-brand">
                  {item.label[locale]}{' '}
                  <span className="text-caption font-normal text-ink-muted">
                    · {item.zoneTitle[locale]}
                  </span>
                </p>
                <p className="mt-1 text-caption text-ink-secondary">{item.reason[locale]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-label={locale === 'te' ? 'మోడల్ చేయని ప్రాంతాలు' : 'Unmodelled areas'}
        className="rounded-panel border border-border-hairline bg-ivory-elevated p-5"
      >
        <div className="flex items-center gap-2 font-heading text-title-sm font-semibold text-navy-brand">
          <AlertTriangle className="h-4 w-4 text-gold-ink" aria-hidden="true" />
          <h2>
            {locale === 'te'
              ? 'అదనపు ఫోటో ఆధారాలు లేకుండా మోడల్ చేయని ప్రాంతాలు'
              : 'Areas Explicitly Excluded Without Additional Photographic Evidence'}
          </h2>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {UNKNOWN_ARCHITECTURAL_AREAS.map((area) => (
            <div
              key={area.id}
              className="rounded-editorial border border-border-hairline bg-clinical-white p-3"
            >
              <p className="text-body-sm font-semibold text-navy-brand">{area.title[locale]}</p>
              <p className="mt-1 text-caption text-ink-muted">{area.reason}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
