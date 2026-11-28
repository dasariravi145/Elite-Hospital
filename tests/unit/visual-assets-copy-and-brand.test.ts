import { describe, expect, it } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  filterGalleryAssetsByCategory,
  getApprovedGalleryAssets,
  getPopulatedGalleryCategories,
  isGalleryPhotoApproved,
} from '@/content/gallery';
import { HOMEPAGE_COPY, HOMEPAGE_FAQS } from '@/content/homepage';
import {
  HOSPITAL_IMAGE_REGISTRY,
  getMissingAuthenticAssetRequirements,
  isDecorativeOrIllustrativeAsset,
  isImageAssetRenderable,
  isSafePublicImageSrc,
} from '@/content/images';
import { ABOUT_PAGE_CONTENT, FACILITIES_PAGE_CONTENT } from '@/content/pages';
import { extractConsultantInitials } from '@/components/doctors/consultant-portrait';
import { isSensitiveAssistantHiddenRoute } from '@/lib/assistant/assistant-action-resolver';
import type { HospitalImageAsset } from '@/types/hospital';

function createSampleAsset(
  overrides: Partial<HospitalImageAsset> = {},
): HospitalImageAsset {
  return {
    id: 'test-asset',
    category: 'hospital_exterior',
    sourceKind: 'authentic_hospital',
    title: { en: 'Hospital Exterior', te: 'ఆసుపత్రి వెలుపలి భాగం' },
    src: '/images/hospital/exterior.jpg',
    alt: {
      en: 'Exterior facade of Elite Hospital in Tirupati',
      te: 'తిరుపతిలోని ఎలైట్ హాస్పిటల్ వెలుపలి భాగం',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    ownershipAndLicense: 'Owned by Elite Hospital, Tirupati',
    verificationStatus: 'verified',
    consentStatus: 'not_applicable',
    publicationApproved: true,
    variants: [],
    intendedDisplayLocation: 'Homepage hero',
    purpose: 'Display authentic hospital exterior',
    priorityEligible: true,
    lastReviewDate: '2026-11-26',
    editorialFallbackTitle: {
      en: 'Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్, తిరుపతి',
    },
    editorialFallbackSubtitle: {
      en: "Reddy and Reddy's Colony, Tirupati",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి',
    },
    internalLaunchNote: 'Internal note',
    ...overrides,
  };
}

describe('Prompt 23 — Visual Assets, Copy & Brand Consistency', () => {
  describe('Safe image source & authenticity gates', () => {
    it('allows verified, consent-cleared, publication-approved local public assets', () => {
      const asset = createSampleAsset();
      expect(isSafePublicImageSrc(asset.src)).toBe(true);
      expect(isImageAssetRenderable(asset)).toBe(true);
    });

    it('excludes missing_asset, pending, rejected, pending_consent, and unapproved assets', () => {
      expect(
        isImageAssetRenderable(
          createSampleAsset({ src: null, verificationStatus: 'missing_asset' }),
        ),
      ).toBe(false);
      expect(
        isImageAssetRenderable(createSampleAsset({ sourceKind: 'pending' })),
      ).toBe(false);
      expect(
        isImageAssetRenderable(createSampleAsset({ sourceKind: 'rejected' })),
      ).toBe(false);
      expect(
        isImageAssetRenderable(
          createSampleAsset({ consentStatus: 'pending_consent' }),
        ),
      ).toBe(false);
      expect(
        isImageAssetRenderable(createSampleAsset({ publicationApproved: false })),
      ).toBe(false);
    });

    it('rejects private storage URLs, path traversal, and unsafe schemes', () => {
      expect(
        isSafePublicImageSrc(
          'https://account.r2.cloudflarestorage.com/bucket/hospital.jpg',
        ),
      ).toBe(false);
      expect(isSafePublicImageSrc('/private/hospital/exterior.jpg')).toBe(false);
      expect(isSafePublicImageSrc('/internal/draft.png')).toBe(false);
      expect(isSafePublicImageSrc('/admin/uploads/doc.jpg')).toBe(false);
      expect(isSafePublicImageSrc('/images/../secret.jpg')).toBe(false);
      expect(isSafePublicImageSrc('javascript:alert(1)')).toBe(false);
      expect(isSafePublicImageSrc('data:image/png;base64,AAA')).toBe(false);
      expect(isSafePublicImageSrc('http://localhost:3000/images/test.jpg')).toBe(
        false,
      );
    });

    it('tracks missing authentic hospital photography slots cleanly without leaking internal notes', () => {
      const missing = getMissingAuthenticAssetRequirements();
      expect(missing.length).toBeGreaterThan(0);
      expect(HOSPITAL_IMAGE_REGISTRY.length).toBeGreaterThanOrEqual(missing.length);
      for (const item of missing) {
        expect(item).not.toHaveProperty('internalLaunchNote');
        expect(item.id).toBeTruthy();
      }
    });

    it('distinguishes decorative or licensed illustrative assets from authentic hospital photos', () => {
      expect(
        isDecorativeOrIllustrativeAsset(
          createSampleAsset({ sourceKind: 'decorative_brand' }),
        ),
      ).toBe(true);
      expect(
        isDecorativeOrIllustrativeAsset(
          createSampleAsset({ sourceKind: 'licensed_medical_stock' }),
        ),
      ).toBe(true);
      expect(isDecorativeOrIllustrativeAsset(createSampleAsset())).toBe(false);
    });
  });

  describe('Consultant portrait & gallery filtering', () => {
    it('extracts clean initials for consultant monogram fallbacks', () => {
      expect(extractConsultantInitials('Dr. Ravi Kumar')).toBe('RK');
      expect(extractConsultantInitials('Dr. Padmavathi')).toBe('P');
      expect(extractConsultantInitials('')).toBe('EH');
    });

    it('accepts only authentic, publication-approved hospital photos in the gallery', () => {
      const approvedExterior = createSampleAsset({
        id: 'gal-1',
        category: 'hospital_exterior',
      });
      const stockAsset = createSampleAsset({
        id: 'gal-2',
        sourceKind: 'licensed_medical_stock',
      });
      const pendingAsset = createSampleAsset({
        id: 'gal-3',
        verificationStatus: 'pending_review',
      });

      expect(isGalleryPhotoApproved(approvedExterior)).toBe(true);
      expect(isGalleryPhotoApproved(stockAsset)).toBe(false);
      expect(isGalleryPhotoApproved(pendingAsset)).toBe(false);

      const approved = getApprovedGalleryAssets([
        approvedExterior,
        stockAsset,
        pendingAsset,
      ]);
      expect(approved.map((a) => a.id)).toEqual(['gal-1']);

      const categories = getPopulatedGalleryCategories(approved);
      expect(categories.map((c) => c.key)).toEqual(['all', 'hospital_exterior']);
      expect(filterGalleryAssetsByCategory(approved, 'facilities')).toEqual([]);
    });
  });

  describe('Hospital facts, tagline, and non-fabricated public copy', () => {
    it('preserves verified brand identity and tagline', () => {
      expect(HOSPITAL_CONFIG.brandName).toBe('Elite Hospital');
      expect(HOSPITAL_CONFIG.tagline.en).toBe('Caring Hands. Curing Hearts.');
      expect(HOSPITAL_CONFIG.contact.primaryDisplay).toBe('077998 10077');
      expect(HOSPITAL_CONFIG.contact.nationalEmergencyNumber).toBe('112');
      expect(HOSPITAL_CONFIG.currency).toBe('INR');
      expect(HOSPITAL_CONFIG.timezone).toBe('Asia/Kolkata');
    });

    it('avoids unverified 24x7 emergency claims and keeps appointment request copy accurate', () => {
      const emergencyFaq = HOMEPAGE_FAQS.find((f) => f.id === 'faq-emergency');
      expect(emergencyFaq?.answer.en).toContain('112');
      expect(emergencyFaq?.answer.en).not.toMatch(/24\/7\s+emergency\s+confirmed/i);

      const consultFaq = HOMEPAGE_FAQS.find((f) => f.id === 'faq-consultation');
      expect(consultFaq?.answer.en).toContain('Request an Appointment');
      expect(consultFaq?.answer.en).toContain('reception');
      expect(HOMEPAGE_COPY.hero.headline.en).toBeTruthy();
      expect(ABOUT_PAGE_CONTENT.brandStatement.eyebrow.en).toBeTruthy();
      expect(FACILITIES_PAGE_CONTENT.capacity.disclaimer.en).toContain(
        'provisional',
      );
    });

    it('keeps chatbot launcher eligible on public pages and hidden on sensitive/admin routes', () => {
      expect(isSensitiveAssistantHiddenRoute('/')).toBe(false);
      expect(isSensitiveAssistantHiddenRoute('/facilities')).toBe(false);
      expect(isSensitiveAssistantHiddenRoute('/gallery')).toBe(false);
      expect(isSensitiveAssistantHiddenRoute('/admin')).toBe(true);
      expect(isSensitiveAssistantHiddenRoute('/login')).toBe(true);
    });
  });
});
