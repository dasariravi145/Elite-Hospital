import type { OriginalReferenceAsset } from '../types';

/**
 * Authoritative read-only reference manifest documenting the 7 original PNG
 * reference files placed in `D:\Projects\Elite-Hospital\reference-originals\`.
 *
 * Original files must never be modified, cropped, enhanced, or exposed raw in
 * public routes where privacy-sensitive details or third-party watermarks appear.
 */
export const ORIGINAL_REFERENCE_MANIFEST: ReadonlyArray<OriginalReferenceAsset> = [
  {
    id: 'ref-100152',
    originalFilename: 'Screenshot 2026-12-18 100152.png',
    category: 'interior_corridor_or_atrium',
    dimensions: { width: 1243, height: 808 },
    format: 'png',
    fileSizeBytes: 1129174,
    orientation: 'landscape',
    sourceType: 'web_gallery_screenshot',
    overlaysOrWatermarks: [
      'Practo gallery UI (<, >, 16/35, thumbs-up/share/flag icons)',
      'Faint centered Practo watermark',
      'Dark top browser/viewer bar',
    ],
    intendedArchitecturalUse:
      'Reference for patient waiting and consultation corridor (left partition wall, slide door decal, 3-seater chrome bench, diamond-inlay tile floor, ceiling lighting, and end Venkateswara mural).',
    confidence: 'medium',
    privacyRisk: 'low',
    permittedUsage:
      'Architectural geometry, material palette, seating type, and flooring pattern reference only.',
    explicitRestrictions: [
      'Do not reproduce Practo UI overlays or centered watermark.',
      'Do not fabricate obscured or partially illegible doctor names on glass panels.',
      'Do not invent the unseen opposite (right-hand) corridor wall.',
    ],
    unknownAreas: [
      'Opposite (right-hand) corridor wall and doors',
      'Exact corridor width and overall length',
      'Rooms behind the framed glass partition',
    ],
  },
  {
    id: 'ref-100334',
    originalFilename: 'Screenshot 2026-12-18 100334.png',
    category: 'exterior_building_facade',
    dimensions: { width: 426, height: 802 },
    format: 'png',
    fileSizeBytes: 436480,
    orientation: 'portrait',
    sourceType: 'cropped_exterior_screenshot',
    overlaysOrWatermarks: ['Thin dark viewer border along edges/bottom'],
    intendedArchitecturalUse:
      'Primary vertical reference for the full front exterior facade: 3 white upper floors with outward-curved central bay, 3x3 4-pane dark-tinted windows, glazed mezzanine band, raised entrance steps, and lower-right 24 Hours passage sign.',
    confidence: 'high',
    privacyRisk: 'low-medium',
    permittedUsage:
      'Front building elevation proportions, window grid, curved center bay geometry, cladding grooves, and signage placement.',
    explicitRestrictions: [
      'Exclude the two partially visible people near the lower stairs.',
      'Do not invent side or rear elevations or rooftop structures.',
      'Do not crop/alter the original reference file.',
    ],
    unknownAreas: [
      'Building depth, side walls, and rear elevation',
      'Rooftop equipment or terrace layout',
      'Exact architectural measurements in meters',
    ],
  },
  {
    id: 'ref-100412',
    originalFilename: 'Screenshot 2026-12-18 100412.png',
    category: 'other_visible_space',
    dimensions: { width: 804, height: 808 },
    format: 'png',
    fileSizeBytes: 807814,
    orientation: 'square_ish',
    sourceType: 'phone_camera_screenshot',
    overlaysOrWatermarks: [
      'Phone camera watermark: vivo X70 Pro | ZEISS, Jan 16, 2025, 19:36',
      'Thin dark bottom viewer border',
    ],
    intendedArchitecturalUse:
      'Reference for the lower-level 24/7 emergency/support passage, overhead red/white service sign, left concrete staircase with stainless steel railing, right beige-tiled wall with handrail/pass-through windows, wheeled stretchers, and indirect glimpse of ground-floor interior window.',
    confidence: 'medium-high',
    privacyRisk: 'medium-high',
    permittedUsage:
      'Corridor geometry, staircase orientation, wall/floor tile colours, handrails, and wayfinding board reference.',
    explicitRestrictions: [
      'Exclude all identifiable patients, visitors, and attendants in the background.',
      'Exclude the partial portrait on the far-left wall poster and parked two-wheeler.',
      'Do not invent rooms inside Pharmacy, Lab, Dialysis, or Emergency bays.',
    ],
    unknownAreas: [
      'Deep rear end of the lower passage',
      'Interior rooms behind pass-through windows (Pharmacy, Lab, Dialysis, ICU)',
      'Full ground-floor reception desk and lobby layout beyond the ceiling fan/wall glimpse',
    ],
  },
  {
    id: 'ref-100506',
    originalFilename: 'Screenshot 2026-12-18 100506.png',
    category: 'patient_ward',
    dimensions: { width: 1261, height: 706 },
    format: 'png',
    fileSizeBytes: 1413888,
    orientation: 'landscape',
    sourceType: 'web_gallery_screenshot',
    overlaysOrWatermarks: [
      'Gallery UI (<, >, 30/35, thumbs-up/share/flag icons)',
    ],
    intendedArchitecturalUse:
      'Reference for the multi-bed inpatient ward/ICU room: grid ceiling with LED panels, two split AC units on left wall, horizontal barred windows, metal-rail beds with teal mattresses/striped sheets, back nursing desk, and wooden cabinets.',
    confidence: 'medium-high',
    privacyRisk: 'high',
    permittedUsage:
      'Empty room geometry, bed arrangement, ceiling lighting, AC placement, and nursing desk layout only.',
    explicitRestrictions: [
      'CRITICAL: Never display this raw photograph publicly or reproduce patient, attendant, or staff likenesses.',
      'Reconstruct only unoccupied beds and architectural/equipment layout.',
      'Do not invent the unseen fourth wall behind the camera.',
    ],
    unknownAreas: [
      'Camera-side (fourth) wall and doorway layout',
      'Exact room dimensions and total bed count outside frame',
      'Connected clinical/utility rooms behind the rear wooden door',
    ],
  },
  {
    id: 'ref-100541',
    originalFilename: 'Screenshot 2026-12-18 100541.png',
    category: 'brochure_and_branding',
    dimensions: { width: 1027, height: 781 },
    format: 'png',
    fileSizeBytes: 942779,
    orientation: 'landscape',
    sourceType: 'brochure_screenshot',
    overlaysOrWatermarks: ['Gallery thumbs-up and share overlay icons bottom-right'],
    intendedArchitecturalUse:
      'Historical Grand Opening invitation/brochure documenting address block, green curved cross mark, and early exterior photo inset.',
    confidence: 'low',
    privacyRisk: 'medium',
    permittedUsage:
      'Supplementary historical branding reference only; never proof of current physical rooms or operational capabilities.',
    explicitRestrictions: [
      'Do not treat brochure bullet lists or speciality claims as proof of physical 3D rooms.',
      'Do not reproduce historical doctor portraits or embed brochure text onto 3D walls.',
    ],
    unknownAreas: [
      'Current verification status of listed historical brochure facilities',
      'Physical layout of any listed specialty/OT/equipment',
    ],
  },
  {
    id: 'ref-100732',
    originalFilename: 'Screenshot 2026-12-18 100732.png',
    category: 'hospital_name_board_and_entrance',
    dimensions: { width: 1072, height: 802 },
    format: 'png',
    fileSizeBytes: 874562,
    orientation: 'landscape',
    sourceType: 'web_gallery_screenshot',
    overlaysOrWatermarks: [
      'Wide dark sidebars framing portrait photo',
      'Left < carousel arrow and bottom-right thumbs-up icon',
    ],
    intendedArchitecturalUse:
      'Primary reference for street-level entrance, full teal curved cross mark, raised 3D orange "Elite Hospital" lettering, italic tagline, striped awning, lime-green porch wall, tiled steps, and lower-right 24 Hours sign.',
    confidence: 'high',
    privacyRisk: 'high',
    permittedUsage:
      'Architectural reconstruction of entrance steps, porch walls, signage fascia, and cross mark.',
    explicitRestrictions: [
      'CRITICAL: Never expose raw image publicly due to identifiable bystanders/patients and readable vehicle licence plates (AP03 CG9310, AP39A M6422, AP03 BJ1174).',
      'Do not reproduce parked scooters, pedestrians, or the 6 small doctor portraits on the porch banner.',
    ],
    unknownAreas: [
      'Interior lobby immediately behind the entrance glass doorway',
      'Side street boundaries outside frame',
    ],
  },
  {
    id: 'ref-100806',
    originalFilename: 'Screenshot 2026-12-18 100806.png',
    category: 'exterior_building_facade',
    dimensions: { width: 591, height: 801 },
    format: 'png',
    fileSizeBytes: 576948,
    orientation: 'portrait',
    sourceType: 'cropped_exterior_screenshot',
    overlaysOrWatermarks: ['Dark side and bottom viewer borders'],
    intendedArchitecturalUse:
      'Wider horizontal crop of the same front facade photograph as 100334.png, confirming right-edge adjacent building context and full 3-bay width across all upper levels.',
    confidence: 'high',
    privacyRisk: 'low-medium',
    permittedUsage:
      'Front building elevation proportions, neighbouring edge context, and lower steps alignment.',
    explicitRestrictions: [
      'Exclude the two partially visible people near the lower stairs.',
      'Do not model unphotographed side/rear elevations.',
    ],
    unknownAreas: [
      'Side and rear elevations',
      'Rooftop layout',
      'Exact structural measurements',
    ],
  },
];
