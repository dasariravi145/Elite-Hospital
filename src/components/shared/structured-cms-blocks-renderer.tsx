'use client';

import Link from 'next/link';
import { Info, ShieldAlert } from 'lucide-react';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import type { StructuredContentBlock } from '@/domain/admin/cms-types';
import { useLanguage } from '@/hooks/use-language';
import { sanitizeApprovedLinkUrl } from '@/lib/security/sanitize-rich-text';
import type { Locale } from '@/types/i18n';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { HospitalStatisticsStrip } from '@/components/medical/hospital-statistics-strip';
import { MedicalImage } from '@/components/medical/medical-image';
import { ClinicalInfoFrame, EditorialSection } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface StructuredCmsBlocksRendererProps {
  readonly blocks: ReadonlyArray<StructuredContentBlock>;
  readonly overrideLocale?: Locale;
  readonly className?: string;
}

/**
 * Safely renders curated structured CMS blocks using existing Elite Hospital
 * editorial components without raw HTML injection.
 */
export function StructuredCmsBlocksRenderer({
  blocks,
  overrideLocale,
  className = '',
}: StructuredCmsBlocksRendererProps) {
  const { locale: activeLocale } = useLanguage();
  const locale = overrideLocale ?? activeLocale;
  const visibleBlocks = blocks
    .filter((block) => block.isVisible)
    .slice()
    .sort((a, b) => a.order - b.order);

  if (visibleBlocks.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      {visibleBlocks.map((block) => {
        const title = block.title?.[locale] ?? '';
        const body = block.body?.[locale] ?? '';
        const safeHref = block.linkHref
          ? sanitizeApprovedLinkUrl(block.linkHref, { allowExternal: true })
          : null;

        if (block.type === 'heading') {
          return (
            <SectionHeading
              key={block.id}
              eyebrow={locale === 'te' ? 'సమాచారం' : 'HOSPITAL INFORMATION'}
              title={title || (locale === 'te' ? 'ఆసుపత్రి వివరాలు' : 'Hospital Overview')}
              subtitle={body || undefined}
            />
          );
        }

        if (block.type === 'notice') {
          const isClinical = block.noticeTone === 'clinical_caution';
          return (
            <div
              key={block.id}
              role="note"
              className="flex items-start gap-3 rounded-panel border border-border-hairline bg-sage-brand/30 p-5"
            >
              {isClinical ? (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
              )}
              <div className="space-y-1">
                {title && <p className="font-semibold text-navy-brand">{title}</p>}
                {body && <p className="text-body-sm text-ink-secondary">{body}</p>}
              </div>
            </div>
          );
        }

        if (block.type === 'feature_list') {
          return (
            <ClinicalInfoFrame key={block.id} title={title || undefined} tone="ivory">
              {body && <p className="mb-3 text-body-sm text-ink-secondary">{body}</p>}
              {block.items && block.items.length > 0 && (
                <ul className="list-disc space-y-2 pl-5 text-body-sm text-ink-secondary">
                  {block.items.map((item, idx) => (
                    <li key={idx}>{item[locale]}</li>
                  ))}
                </ul>
              )}
            </ClinicalInfoFrame>
          );
        }

        if (block.type === 'hospital_stats') {
          return <HospitalStatisticsStrip key={block.id} locale={locale} />;
        }

        if (block.type === 'consultation_cta') {
          return (
            <div
              key={block.id}
              className="rounded-panel border border-border-hairline bg-ivory-brand p-6"
            >
              {title && (
                <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                  {title}
                </h3>
              )}
              {body && <p className="mt-1.5 text-body-sm text-ink-secondary">{body}</p>}
              <div className="mt-4">
                <ConsultationCta variant="primary" showReceptionPhone />
              </div>
            </div>
          );
        }

        if (block.type === 'contact_section') {
          return <HospitalContactPanel key={block.id} locale={locale} />;
        }

        if (block.type === 'image' && block.mediaAssetKey) {
          const asset = getImageAssetById(block.mediaAssetKey);
          if (!asset || !isImageAssetRenderable(asset)) {
            return (
              <ClinicalInfoFrame key={block.id} title={title || undefined} tone="white">
                <p className="text-body-sm text-ink-secondary">
                  {body ||
                    (locale === 'te'
                      ? 'చిత్రం ఆసుపత్రి మీడియా సమీక్షలో ఉంది.'
                      : 'Hospital imagery awaiting final media verification.')}
                </p>
              </ClinicalInfoFrame>
            );
          }
          return (
            <div key={block.id} className="overflow-hidden rounded-panel border border-border-hairline">
              <MedicalImage asset={asset} locale={locale} showCaption />
            </div>
          );
        }

        return (
          <EditorialSection key={block.id} surface="white" withTopDivider={false} className="!py-6">
            <div className="space-y-3">
              {title && (
                <h3 className="font-heading text-title-md font-semibold text-navy-brand">
                  {title}
                </h3>
              )}
              {body && <p className="max-w-reading text-body-md leading-relaxed text-ink-secondary">{body}</p>}
              {safeHref && block.linkLabel && (
                <Link
                  href={safeHref}
                  className="inline-flex min-h-[40px] items-center text-body-sm font-semibold text-emerald-brand hover:underline"
                >
                  {block.linkLabel[locale]}
                </Link>
              )}
            </div>
          </EditorialSection>
        );
      })}
    </div>
  );
}
