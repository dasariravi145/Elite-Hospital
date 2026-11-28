import { HOSPITAL_IMAGE_REGISTRY, isImageAssetRenderable } from '@/content/images';
import type { HospitalImageAsset, ImageCategory } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type GalleryFilterKey =
  | 'all'
  | 'hospital_exterior'
  | 'hospital_entrance'
  | 'reception_waiting'
  | 'patient_rooms'
  | 'facilities'
  | 'medical_equipment'
  | 'hospital_team'
  | 'hospital_events';

export interface GalleryCategoryDefinition {
  key: GalleryFilterKey;
  label: LocalizedText;
  assetCategories: ReadonlyArray<ImageCategory>;
}

export const GALLERY_CATEGORY_DEFINITIONS: ReadonlyArray<GalleryCategoryDefinition> = [
  {
    key: 'all',
    label: { en: 'All Photos', te: 'అన్ని చిత్రాలు' },
    assetCategories: [],
  },
  {
    key: 'hospital_exterior',
    label: { en: 'Hospital Exterior', te: 'ఆసుపత్రి బాహ్య దృశ్యం' },
    assetCategories: ['hospital_exterior', 'hospital_signage'],
  },
  {
    key: 'hospital_entrance',
    label: { en: 'Entrance', te: 'ప్రధాన ద్వారం' },
    assetCategories: ['hospital_entrance'],
  },
  {
    key: 'reception_waiting',
    label: { en: 'Reception & Waiting Areas', te: 'రిసెప్షన్ & వేచి ఉండే ప్రదేశం' },
    assetCategories: ['reception_waiting'],
  },
  {
    key: 'patient_rooms',
    label: { en: 'Patient Rooms', te: 'ఇన్‌పేషెంట్ గదులు' },
    assetCategories: ['patient_rooms'],
  },
  {
    key: 'facilities',
    label: { en: 'Hospital Facilities', te: 'ఆసుపత్రి సౌకర్యాలు' },
    assetCategories: ['icu_facilities', 'pharmacy', 'radiology_xray', 'medical_consultations'],
  },
  {
    key: 'medical_equipment',
    label: { en: 'Medical Equipment', te: 'వైద్య పరికరాలు' },
    assetCategories: ['medical_equipment'],
  },
  {
    key: 'hospital_team',
    label: { en: 'Hospital Team', te: 'ఆసుపత్రి బృందం' },
    assetCategories: ['hospital_team'],
  },
  {
    key: 'hospital_events',
    label: { en: 'Approved Hospital Events', te: 'ఆసుపత్రి కార్యక్రమాలు' },
    assetCategories: ['hospital_gallery'],
  },
];

/**
 * Enforces strict gallery eligibility:
 * 1. Asset must pass `isImageAssetRenderable` (verified, non-null src, valid consent, publicationApproved !== false)
 * 2. Must represent genuine Elite Hospital photography (`sourceKind === 'authentic_hospital'`)
 * 3. Must explicitly carry `publicationApproved === true`
 */
export function isGalleryPhotoApproved(asset: HospitalImageAsset): boolean {
  if (!isImageAssetRenderable(asset)) {
    return false;
  }
  if (asset.sourceKind !== 'authentic_hospital') {
    return false;
  }
  return asset.publicationApproved === true;
}

export function getApprovedGalleryAssets(
  registry: ReadonlyArray<HospitalImageAsset> = HOSPITAL_IMAGE_REGISTRY,
): ReadonlyArray<HospitalImageAsset> {
  return registry.filter(isGalleryPhotoApproved);
}

export function filterGalleryAssetsByCategory(
  assets: ReadonlyArray<HospitalImageAsset>,
  filterKey: GalleryFilterKey,
): ReadonlyArray<HospitalImageAsset> {
  if (filterKey === 'all') {
    return assets;
  }

  const categoryDef = GALLERY_CATEGORY_DEFINITIONS.find((cat) => cat.key === filterKey);
  if (!categoryDef) {
    return [];
  }

  return assets.filter((asset) => categoryDef.assetCategories.includes(asset.category));
}

/**
 * Computes active filter options containing ONLY categories with >= 1 approved photograph.
 * Never displays empty category buttons or unpublished asset counts.
 */
export function getPopulatedGalleryCategories(
  approvedAssets: ReadonlyArray<HospitalImageAsset>,
): ReadonlyArray<{ key: GalleryFilterKey; label: LocalizedText; count: number }> {
  if (approvedAssets.length === 0) {
    return [];
  }

  const populated: Array<{ key: GalleryFilterKey; label: LocalizedText; count: number }> = [
    {
      key: 'all',
      label: GALLERY_CATEGORY_DEFINITIONS[0]?.label ?? {
        en: 'All Photos',
        te: 'అన్ని చిత్రాలు',
      },
      count: approvedAssets.length,
    },
  ];

  for (const def of GALLERY_CATEGORY_DEFINITIONS.slice(1)) {
    const count = approvedAssets.filter((asset) =>
      def.assetCategories.includes(asset.category),
    ).length;

    if (count > 0) {
      populated.push({
        key: def.key,
        label: def.label,
        count,
      });
    }
  }

  return populated;
}
