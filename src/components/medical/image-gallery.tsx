'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import { isImageAssetRenderable } from '@/content/images';
import { cn } from '@/lib/cn';
import type { HospitalImageAsset } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { MedicalImage } from '@/components/medical/medical-image';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/states';

export interface AccessibleGalleryDialogProps {
  assets: ReadonlyArray<HospitalImageAsset>;
  activeIndex: number | null;
  onClose: () => void;
  onSelectIndex: (nextIndex: number) => void;
  locale?: Locale;
}

export function AccessibleGalleryDialog({
  assets,
  activeIndex,
  onClose,
  onSelectIndex,
  locale = 'en',
}: AccessibleGalleryDialogProps) {
  const isOpen = activeIndex !== null && Boolean(assets[activeIndex]);
  const currentAsset = activeIndex !== null ? assets[activeIndex] : undefined;
  const total = assets.length;

  useEffect(() => {
    if (!isOpen || activeIndex === null || total <= 1) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onSelectIndex((activeIndex + 1) % total);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onSelectIndex((activeIndex - 1 + total) % total);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeIndex, total, onSelectIndex]);

  if (!currentAsset || activeIndex === null) {
    return null;
  }

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={currentAsset.title[locale]}
      description={
        total > 1 ? `Image ${activeIndex + 1} of ${total}` : undefined
      }
      className="max-w-3xl"
    >
      <div className="flex flex-col gap-4">
        <MedicalImage
          asset={currentAsset}
          locale={locale}
          showCaption
          sizes="(max-width: 768px) 95vw, 720px"
        />

        {total > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-border-hairline pt-4">
            <button
              type="button"
              onClick={() => onSelectIndex((activeIndex - 1 + total) % total)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{locale === 'te' ? 'మునుపటిది' : 'Previous'}</span>
            </button>

            <span aria-live="polite" className="text-caption font-medium text-ink-muted">
              {activeIndex + 1} / {total}
            </span>

            <button
              type="button"
              onClick={() => onSelectIndex((activeIndex + 1) % total)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <span>{locale === 'te' ? 'తదుపరిది' : 'Next'}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export interface ImageGalleryProps {
  assets: ReadonlyArray<HospitalImageAsset>;
  locale?: Locale;
  verifiedOnly?: boolean;
  className?: string;
}

export function ImageGallery({
  assets,
  locale = 'en',
  verifiedOnly = false,
  className,
}: ImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const displayAssets = verifiedOnly
    ? assets.filter((asset) => isImageAssetRenderable(asset))
    : assets;

  if (displayAssets.length === 0) {
    return (
      <EmptyState
        title={
          locale === 'te'
            ? 'ధృవీకరించబడిన ఆసుపత్రి చిత్రాలు త్వరలో అందుబాటులో ఉంటాయి'
            : 'Hospital gallery photographs are being prepared'
        }
        description={
          locale === 'te'
            ? 'ఎలైట్ హాస్పిటల్ యాజమాన్యం అనుమతించిన అసలైన ప్రాంగణ చిత్రాలు మాత్రమే ఇక్కడ ప్రచురించబడతాయి.'
            : 'Only authentic, management-verified photographs of Elite Hospital, Tirupati are published in this gallery.'
        }
        className={className}
      />
    );
  }

  return (
    <>
      <div className={cn('grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3', className)}>
        {displayAssets.map((asset, index) => (
          <div key={asset.id} className="group flex flex-col gap-2">
            <MedicalImage asset={asset} locale={locale} />
            <button
              type="button"
              onClick={() => setSelectedIndex(index)}
              className="inline-flex min-h-[40px] items-center justify-between gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-3.5 py-2 text-body-sm font-medium text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <span className="truncate">{asset.title[locale]}</span>
              <Expand className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <AccessibleGalleryDialog
        assets={displayAssets}
        activeIndex={selectedIndex}
        onClose={() => setSelectedIndex(null)}
        onSelectIndex={setSelectedIndex}
        locale={locale}
      />
    </>
  );
}
