export const CINEMATIC_MEDIA_VERSION = '20261218-ai100334';

export interface OriginalPhotoProvenanceRecord {
  readonly originalFilename: string;
  readonly originalDimensions: string;
  readonly assetClassification?: 'real_photograph_derivative' | 'ai_restored_architectural_visualization' | 'historical_reference_excluded';
  readonly selectedForPublicUse: boolean;
  readonly derivativePath: string | null;
  readonly outputDimensions: string | null;
  readonly outputSizeBytes: number | null;
  readonly processingOperations: string;
  readonly privacyStatus: 'safe_after_crop' | 'high_risk_excluded' | 'bystanders_excluded' | 'third_party_watermark_excluded';
  readonly publicationAuthorizationStatus: 'pending_written_owner_confirmation' | 'not_published_blocked';
  readonly contentSummary: string;
}

/**
 * Derivative provenance for Elite Hospital architectural exterior and entrance media.
 * Protects privacy-sensitive patient/staff/license-plate content, excludes unverified
 * lower-porch service signage, and distinguishes genuine documentary photographs
 * (`100732.png` entrance, historical `100806.png`) from the user-supplied AI-restored
 * architectural visualization (`100334.png`, 1024x1536).
 */
export const CINEMATIC_PHOTO_PROVENANCE: ReadonlyArray<OriginalPhotoProvenanceRecord> = [
  {
    originalFilename: 'Screenshot 2026-12-18 100334.png',
    originalDimensions: '1024x1536',
    assetClassification: 'ai_restored_architectural_visualization',
    selectedForPublicUse: true,
    derivativePath: '/images/hospital-cinematic/exterior-facade-real.webp',
    outputDimensions: '900x1082',
    outputSizeBytes: 127936,
    processingOperations:
      'AI-restored architectural visualization (NOT an unaltered documentary photograph): cropped cleanly (8,0,1008,1202) strictly above the lower-right porch 24-hr/ICU/Pharmacy/Lab signage so unverified claims are never displayed; Lanczos resampling to 900x1082; WebP quality 88.',
    privacyStatus: 'safe_after_crop',
    publicationAuthorizationStatus: 'pending_written_owner_confirmation',
    contentSummary:
      'AI-restored 3-story sunlit curved white architectural visualization showing glazed mezzanine, Elite Hospitals signboard, and striped awning.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100334.png',
    originalDimensions: '1024x1536',
    assetClassification: 'ai_restored_architectural_visualization',
    selectedForPublicUse: true,
    derivativePath: '/images/hospital-cinematic/exterior-upper-bays-real.webp',
    outputDimensions: '960x600',
    outputSizeBytes: 49040,
    processingOperations:
      'AI-restored architectural visualization (NOT an unaltered documentary photograph): aspect-locked upper-bay crop from restored 100334.png (1024x1536); Lanczos resampling; WebP quality 88.',
    privacyStatus: 'safe_after_crop',
    publicationAuthorizationStatus: 'pending_written_owner_confirmation',
    contentSummary:
      'AI-restored upper architectural bays showing white cladding seams, dark-tinted glass, and curved central projection.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100732.png',
    originalDimensions: '1072x802',
    assetClassification: 'real_photograph_derivative',
    selectedForPublicUse: true,
    derivativePath: '/images/hospital-cinematic/entrance-signage-awning-real.webp',
    outputDimensions: '840x520',
    outputSizeBytes: 56836,
    processingOperations:
      'Preserved real entrance photograph derivative (retouched non-generative crop 366,58,876,330 above crowds, banners, and motorcycles): localized wire & wall blemish cleanup, deblocking, daylight balance; WebP quality 88.',
    privacyStatus: 'safe_after_crop',
    publicationAuthorizationStatus: 'pending_written_owner_confirmation',
    contentSummary:
      'Genuine entrance photograph bearing green curved cross mark, raised orange Elite Hospital lettering, tagline, and canopy.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100806.png',
    originalDimensions: '591x801',
    assetClassification: 'historical_reference_excluded',
    selectedForPublicUse: false,
    derivativePath: null,
    outputDimensions: null,
    outputSizeBytes: null,
    processingOperations:
      'Genuine original reference photograph preserved as historical architectural evidence; superseded on public homepage hero by higher-resolution AI-restored 100334.png visualization.',
    privacyStatus: 'bystanders_excluded',
    publicationAuthorizationStatus: 'not_published_blocked',
    contentSummary: 'Original street exterior screenshot preserved as architectural baseline evidence.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100152.png',
    originalDimensions: '1243x808',
    selectedForPublicUse: false,
    derivativePath: null,
    outputDimensions: null,
    outputSizeBytes: null,
    processingOperations: 'Excluded from public release assets without removing third-party watermark.',
    privacyStatus: 'third_party_watermark_excluded',
    publicationAuthorizationStatus: 'not_published_blocked',
    contentSummary: 'Practo gallery screenshot of waiting/consultation corridor with centered Practo watermark.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100412.png',
    originalDimensions: '804x808',
    selectedForPublicUse: false,
    derivativePath: null,
    outputDimensions: null,
    outputSizeBytes: null,
    processingOperations: 'Excluded due to seated patients/visitors, camera watermark, and unverified lower 24/7 signage.',
    privacyStatus: 'high_risk_excluded',
    publicationAuthorizationStatus: 'not_published_blocked',
    contentSummary: 'Lower-level corridor phone photograph containing visitors, bike, and unverified 24/7 service sign.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100506.png',
    originalDimensions: '1261x706',
    selectedForPublicUse: false,
    derivativePath: null,
    outputDimensions: null,
    outputSizeBytes: null,
    processingOperations: 'Excluded strictly to protect identifiable patients, attendants, and clinical staff.',
    privacyStatus: 'high_risk_excluded',
    publicationAuthorizationStatus: 'not_published_blocked',
    contentSummary: 'Occupied multi-bed inpatient ward gallery screenshot with identifiable individuals.',
  },
  {
    originalFilename: 'Screenshot 2026-12-18 100541.png',
    originalDimensions: '1027x781',
    selectedForPublicUse: false,
    derivativePath: null,
    outputDimensions: null,
    outputSizeBytes: null,
    processingOperations: 'Excluded historical brochure containing unverified claims and doctor portraits.',
    privacyStatus: 'high_risk_excluded',
    publicationAuthorizationStatus: 'not_published_blocked',
    contentSummary: 'Historical Grand Opening brochure reference only.',
  },
];

export interface CinematicSequenceProvenanceRecord {
  readonly id: 'seq-opening' | 'seq-arrival';
  readonly directoryUrl: string;
  readonly frameCount: number;
  readonly frameDimensions: string;
  readonly totalSizeBytes: number;
  readonly sourcePhotographs: ReadonlyArray<{
    readonly originalFilename: string;
    readonly originalDimensions: string;
  }>;
  readonly motionDesign: string;
  readonly privacyStatus: 'safe_after_crop';
  readonly publicationAuthorizationStatus: 'pending_written_owner_confirmation';
}

/**
 * Offline Pillow-generated WebP frame sequences for homepage canvas scrubbing.
 * Exterior sequence frames derive from the AI-restored architectural visualization
 * (`100334.png`, cropped above unverified porch claims); arrival canopy frames 15..24
 * preserve the genuine `100732.png` entrance photograph derivative.
 */
export const CINEMATIC_SEQUENCE_PROVENANCE: ReadonlyArray<CinematicSequenceProvenanceRecord> = [
  {
    id: 'seq-opening',
    directoryUrl: '/images/hospital-cinematic/sequences/opening',
    frameCount: 20,
    frameDimensions: '784x560',
    totalSizeBytes: 1061788,
    sourcePhotographs: [
      {
        originalFilename: 'Screenshot 2026-12-18 100334.png',
        originalDimensions: '1024x1536',
      },
    ],
    motionDesign:
      'AI-restored architectural visualization sequence (NOT an unaltered documentary photograph): smoothstep pullback from unclipped cross emblem and Elite Hospitals signage to sunlit 3-story curved facade (~2.3s intro reveal + synchronized reverse scroll scrub, cropped strictly above lower porch service board).',
    privacyStatus: 'safe_after_crop',
    publicationAuthorizationStatus: 'pending_written_owner_confirmation',
  },
  {
    id: 'seq-arrival',
    directoryUrl: '/images/hospital-cinematic/sequences/arrival',
    frameCount: 24,
    frameDimensions: '840x520',
    totalSizeBytes: 1032108,
    sourcePhotographs: [
      {
        originalFilename: 'Screenshot 2026-12-18 100334.png',
        originalDimensions: '1024x1536',
      },
      {
        originalFilename: 'Screenshot 2026-12-18 100732.png',
        originalDimensions: '1072x802',
      },
    ],
    motionDesign:
      'Pinned reversible scroll-scrubbed transition from AI-restored exterior visualization (frames 1..12, cropped safely above lower signage) through a 4-frame #0B2226 dip dissolve into preserved genuine 100732.png entrance canopy photography (frames 15..24).',
    privacyStatus: 'safe_after_crop',
    publicationAuthorizationStatus: 'pending_written_owner_confirmation',
  },
];
