export type PagePlacementKey =
  | 'homepage'
  | 'about'
  | 'specialities'
  | 'treatments'
  | 'doctors'
  | 'facilities'
  | 'gallery'
  | 'contact';

export interface ImagePlacementItem {
  slotKey: string;
  assetId: string;
  authenticHospitalOnly: boolean;
  responsiveSizes: string;
  priorityEligible: boolean;
}

/**
 * Typed placement configuration mapping future public pages to audited assets
 * in `HOSPITAL_IMAGE_REGISTRY`. Ensures general stock is never presented as
 * proof of Elite Hospital buildings, staff, or doctors.
 */
export const IMAGE_PLACEMENT_PLAN: Record<
  PagePlacementKey,
  ReadonlyArray<ImagePlacementItem>
> = {
  homepage: [
    {
      slotKey: 'hero_campus',
      assetId: 'img-hospital-exterior',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 1024px) 100vw, 48vw',
      priorityEligible: true,
    },
    {
      slotKey: 'consultation_moment',
      assetId: 'img-medical-consultations',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 45vw',
      priorityEligible: false,
    },
    {
      slotKey: 'facilities_highlight',
      assetId: 'img-icu-facilities',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 42vw',
      priorityEligible: false,
    },
    {
      slotKey: 'care_team',
      assetId: 'img-hospital-team',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: false,
    },
  ],
  about: [
    {
      slotKey: 'about_exterior',
      assetId: 'img-hospital-exterior',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 1024px) 100vw, 55vw',
      priorityEligible: true,
    },
    {
      slotKey: 'about_reception',
      assetId: 'img-reception-waiting',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 45vw',
      priorityEligible: false,
    },
    {
      slotKey: 'about_team',
      assetId: 'img-hospital-team',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: false,
    },
  ],
  specialities: [
    {
      slotKey: 'orthopaedics',
      assetId: 'img-spec-orthopaedics',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'gynaecology',
      assetId: 'img-spec-gynaecology',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'general_medicine',
      assetId: 'img-spec-general-medicine',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'dermatology',
      assetId: 'img-spec-dermatology',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'endocrinology',
      assetId: 'img-spec-endocrinology',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'physiotherapy',
      assetId: 'img-spec-physiotherapy',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'psychiatry',
      assetId: 'img-spec-psychiatry',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'rheumatology',
      assetId: 'img-spec-rheumatology',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
  ],
  treatments: [
    {
      slotKey: 'joint_care',
      assetId: 'img-treatment-joint-care',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 42vw',
      priorityEligible: false,
    },
    {
      slotKey: 'maternity_care',
      assetId: 'img-treatment-maternity',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 42vw',
      priorityEligible: false,
    },
    {
      slotKey: 'rehabilitation',
      assetId: 'img-treatment-rehabilitation',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 42vw',
      priorityEligible: false,
    },
    {
      slotKey: 'metabolic_surgical',
      assetId: 'img-treatment-metabolic-surgical',
      authenticHospitalOnly: false,
      responsiveSizes: '(max-width: 768px) 100vw, 42vw',
      priorityEligible: false,
    },
  ],
  doctors: [
    {
      slotKey: 'consultant_portrait',
      assetId: 'img-consultant-portrait-template',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 640px) 80vw, 300px',
      priorityEligible: false,
    },
  ],
  facilities: [
    {
      slotKey: 'patient_rooms',
      assetId: 'img-patient-rooms',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 45vw',
      priorityEligible: false,
    },
    {
      slotKey: 'icu',
      assetId: 'img-icu-facilities',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 45vw',
      priorityEligible: false,
    },
    {
      slotKey: 'pharmacy',
      assetId: 'img-pharmacy',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
    {
      slotKey: 'x_ray',
      assetId: 'img-radiology-xray',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
  ],
  gallery: [
    {
      slotKey: 'gallery_exterior',
      assetId: 'img-hospital-exterior',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: false,
    },
    {
      slotKey: 'gallery_entrance',
      assetId: 'img-hospital-entrance',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: false,
    },
    {
      slotKey: 'gallery_waiting',
      assetId: 'img-waiting-lounge',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: false,
    },
    {
      slotKey: 'gallery_equipment',
      assetId: 'img-medical-equipment',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: false,
    },
  ],
  contact: [
    {
      slotKey: 'contact_exterior',
      assetId: 'img-hospital-exterior',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 50vw',
      priorityEligible: true,
    },
    {
      slotKey: 'contact_signage',
      assetId: 'img-hospital-signage',
      authenticHospitalOnly: true,
      responsiveSizes: '(max-width: 768px) 100vw, 40vw',
      priorityEligible: false,
    },
  ],
};
