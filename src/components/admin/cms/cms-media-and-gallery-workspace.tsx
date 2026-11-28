'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CMS_MEDIA_CATEGORIES,
  type ExtendedManagedMediaAssetEntity,
  type GalleryAlbumEntity,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  archiveCmsMediaAsset,
  registerCmsMediaAsset,
  saveCmsGalleryAlbum,
} from '@/lib/api/admin-cms-contracts';
import { Button } from '@/components/ui/button';
import {
  CmsLifecycleBadge,
  CmsSubnavigationBar,
  hasCmsPermission,
} from './cms-shared-badges';

export function CmsMediaLibraryWorkspace({
  context,
  initialAssets,
  r2Configured,
  selectedAsset,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialAssets: ReadonlyArray<ExtendedManagedMediaAssetEntity>;
  readonly r2Configured: boolean;
  readonly selectedAsset?: ExtendedManagedMediaAssetEntity | null;
}) {
  const { locale } = useLanguage();
  const [assets, setAssets] = useState(initialAssets);
  const [assetKey, setAssetKey] = useState(selectedAsset?.assetKey ?? '');
  const [category, setCategory] = useState<string>(
    selectedAsset?.category ?? CMS_MEDIA_CATEGORIES[0],
  );
  const [mimeType, setMimeType] = useState(selectedAsset?.mimeType ?? 'image/webp');
  const [byteSize, setByteSize] = useState(selectedAsset?.byteSize ?? 120000);
  const [width, setWidth] = useState(selectedAsset?.width ?? 1200);
  const [height, setHeight] = useState(selectedAsset?.height ?? 800);
  const [altEn, setAltEn] = useState(selectedAsset?.altEn ?? '');
  const [altTe, setAltTe] = useState(selectedAsset?.altTe ?? '');
  const [provenance, setProvenance] = useState(
    selectedAsset?.provenance ?? 'Elite Hospital verified campus shoot',
  );
  const [consentApproved, setConsentApproved] = useState(
    selectedAsset?.consentApproved ?? false,
  );
  const [identifiablePatient, setIdentifiablePatient] = useState(
    Boolean(selectedAsset?.isIdentifiablePatientPresent),
  );
  const [publicationEligible, setPublicationEligible] = useState(
    selectedAsset?.publicationEligible ?? false,
  );
  const [checksum, setChecksum] = useState(selectedAsset?.sha256Checksum ?? '');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canManageMedia = hasCmsPermission(context, 'media.manage');

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await registerCmsMediaAsset({
      assetId: selectedAsset?.id,
      expectedVersion: selectedAsset?.version,
      assetKey,
      category,
      mimeType,
      byteSize: Number(byteSize),
      width: Number(width),
      height: Number(height),
      altEn,
      altTe,
      provenance,
      consentApproved,
      publicationEligible,
      isIdentifiablePatientPresent: identifiablePatient,
      sha256Checksum: checksum || null,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setAssets((prev) => [res.data.asset, ...prev.filter((a) => a.id !== res.data.asset.id)]);
    setFeedback(
      `${res.data.uploadContract.statusMessage} Asset key "${res.data.asset.assetKey}" saved cleanly (${res.data.asset.storageProviderStatus}).`,
    );
  }

  async function handleArchive(asset: ExtendedManagedMediaAssetEntity) {
    setBusy(true);
    setFeedback(null);
    const res = await archiveCmsMediaAsset(asset.id, asset.version);
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    setFeedback(`Archived unused media asset "${asset.assetKey}".`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/media" />

      {!r2Configured && (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-panel border border-gold-brand/40 bg-ivory-brand p-4 text-body-sm text-ink-secondary"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
          <div>
            <p className="font-semibold text-navy-brand">
              Cloudflare R2 Storage Unavailable (Honest Fallback Mode)
            </p>
            <p className="text-caption">
              {ADMIN_UI_COPY.cmsGovernance.storageUnavailableBanner[locale]}
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm text-navy-brand">
          {feedback}
        </div>
      )}

      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Hospital Media Registry ({assets.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {assets.map((asset) => (
            <div key={asset.id} className="rounded-editorial border border-border-hairline p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/admin/media/${asset.id}`}
                  className="inline-flex items-center gap-1.5 font-mono text-caption font-semibold text-emerald-brand hover:underline"
                >
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  {asset.assetKey}
                </Link>
                <span className="rounded-pill bg-ivory-brand px-2.5 py-0.5 text-[0.7rem] font-semibold text-navy-brand">
                  {asset.storageProviderStatus}
                </span>
              </div>
              <p className="mt-1.5 text-body-sm text-navy-brand">{asset.altEn}</p>
              <p className="text-caption text-ink-muted">
                {asset.mimeType} · {asset.width}x{asset.height} · Consent:{' '}
                {asset.consentApproved ? 'Approved' : 'Pending'} · Refs: {asset.usageCount ?? 0}
              </p>
              {canManageMedia && (
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    className="!min-h-[34px] !px-2.5 !py-1 text-caption"
                    disabled={busy}
                    onClick={() => handleArchive(asset)}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    Archive Unused
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {canManageMedia && (
        <form onSubmit={handleRegister} className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
          <h3 className="flex items-center gap-2 font-heading text-title-sm font-semibold text-navy-brand">
            <Upload className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
            {selectedAsset ? `Update Media "${selectedAsset.assetKey}"` : 'Prepare & Register Verified Media Asset'}
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input required aria-label="Asset Key" placeholder="img-hospital-exterior" value={assetKey} onChange={(e) => setAssetKey(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <select aria-label="Media Category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
              {CMS_MEDIA_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select aria-label="MIME Type" value={mimeType} onChange={(e) => setMimeType(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
              <option value="image/webp">image/webp</option>
              <option value="image/jpeg">image/jpeg</option>
              <option value="image/png">image/png</option>
              <option value="image/avif">image/avif</option>
            </select>
            <input required aria-label="Alt Text English" placeholder="Accessible Alt Text (EN)" value={altEn} onChange={(e) => setAltEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input aria-label="Alt Text Telugu" placeholder="Alt Text (TE draft)" value={altTe} onChange={(e) => setAltTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input required aria-label="Provenance" placeholder="Ownership / provenance" value={provenance} onChange={(e) => setProvenance(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input type="number" aria-label="Width" value={width} onChange={(e) => setWidth(Number(e.target.value))} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input type="number" aria-label="Height" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input aria-label="SHA256 Checksum" placeholder="Optional SHA-256 hex checksum" value={checksum} onChange={(e) => setChecksum(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input type="hidden" value={byteSize} onChange={(e) => setByteSize(Number(e.target.value))} />
          </div>
          <div className="flex flex-wrap gap-4 text-caption">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={identifiablePatient} onChange={(e) => setIdentifiablePatient(e.target.checked)} />
              Identifiable patient present
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={consentApproved} onChange={(e) => setConsentApproved(e.target.checked)} />
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
              Signed Consent Documented
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={publicationEligible} onChange={(e) => setPublicationEligible(e.target.checked)} />
              Publication Eligible
            </label>
          </div>
          <Button type="submit" disabled={busy}>
            <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Validate & Register Asset Contract
          </Button>
        </form>
      )}
    </div>
  );
}

export function CmsGalleryAlbumsWorkspace({
  context,
  initialAlbums,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialAlbums: ReadonlyArray<GalleryAlbumEntity>;
}) {
  const [albums, setAlbums] = useState(initialAlbums);
  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [assetKey, setAssetKey] = useState('');
  const [publish, setPublish] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleCreateAlbum(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsGalleryAlbum({
      slug,
      title: { en: titleEn, te: titleTe },
      status: canPublish && publish ? 'PUBLISHED' : 'DRAFT',
      items: assetKey
        ? [{ mediaAssetKey: assetKey, caption: null, altText: { en: titleEn, te: titleTe }, displayOrder: 0 }]
        : [],
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setAlbums((prev) => [res.data, ...prev]);
    setSlug('');
    setTitleEn('');
    setAssetKey('');
    setFeedback(`Gallery album "${res.data.slug}" saved cleanly.`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/gallery" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}
      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Hospital Gallery Albums ({albums.length})
        </h2>
        {albums.map((alb) => (
          <div key={alb.id} className="rounded-editorial border border-border-hairline p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-navy-brand">{alb.title.en}</span>
              <CmsLifecycleBadge status={alb.status} />
            </div>
            <p className="mt-1 text-caption text-ink-muted">
              Slug: {alb.slug} · {alb.items.length} media items
            </p>
          </div>
        ))}
      </div>
      {canUpdate && (
        <form onSubmit={handleCreateAlbum} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <input required aria-label="Album Slug" placeholder="campus-facilities" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Album Title EN" placeholder="Album Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Album Title TE" placeholder="Album Title (TE)" value={titleTe} onChange={(e) => setTitleTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Consented Media Key" placeholder="Optional media assetKey (e.g. img-reception-waiting)" value={assetKey} onChange={(e) => setAssetKey(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          {canPublish && (
            <label className="inline-flex items-center gap-2 text-caption">
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
              Publish album (validates media consent on server)
            </label>
          )}
          <div>
            <Button type="submit">Save Gallery Album</Button>
          </div>
        </form>
      )}
    </div>
  );
}
