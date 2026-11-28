import { describe, expect, it } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOSPITAL_IMAGE_REGISTRY } from '@/content/images';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import {
  LISTED_PROCEDURES,
  LISTED_SUPPORT_SERVICES,
} from '@/content/treatments';
import { buildHospitalStructuredData } from '@/lib/seo/structured-data';

describe('Hospital central configuration & verification governance', () => {
  it('stores supplied hospital facts as provisional until verified', () => {
    expect(HOSPITAL_CONFIG.brandName).toBe('Elite Hospital');
    expect(HOSPITAL_CONFIG.teluguName).toBe('ఎలైట్ హాస్పిటల్');
    expect(HOSPITAL_CONFIG.timezone).toBe('Asia/Kolkata');
    expect(HOSPITAL_CONFIG.currency).toBe('INR');
    expect(HOSPITAL_CONFIG.capacity.totalHospitalBeds.value).toBe(100);
    expect(HOSPITAL_CONFIG.capacity.icuBeds.value).toBe(10);
    expect(HOSPITAL_CONFIG.address.verification.verificationStatus).toBe('provisional');
  });

  it('registers all 8 supplied specialities, 8 procedures, and 2 services', () => {
    expect(SPECIALITIES_REGISTRY).toHaveLength(8);
    expect(LISTED_PROCEDURES).toHaveLength(8);
    expect(LISTED_SUPPORT_SERVICES).toHaveLength(2);
  });

  it('omits unverified aggregateRating from public JSON-LD structured data', () => {
    const schema = buildHospitalStructuredData();
    expect(schema.aggregateRating).toBeUndefined();
    expect(schema.telephone).toBe('+91 7799810077');
  });

  it('does not include fabricated image file paths for missing hospital assets', () => {
    expect(HOSPITAL_IMAGE_REGISTRY.length).toBeGreaterThanOrEqual(25);
    for (const asset of HOSPITAL_IMAGE_REGISTRY) {
      if (asset.verificationStatus === 'missing_asset') {
        expect(asset.src).toBeNull();
      }
    }
  });
});
