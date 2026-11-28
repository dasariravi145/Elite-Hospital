import type { HospitalProfile, VerificationMetadata } from '@/types/hospital';

const SUPPLIED_PROVISIONAL_META: VerificationMetadata = {
  sourceReference: 'Initial hospital intake brief (supplied specification)',
  verificationStatus: 'provisional',
  lastVerifiedAt: null,
  verificationNote:
    'Treated as provisional until formally confirmed in writing by Elite Hospital management.',
};

export const HOSPITAL_CONFIG: HospitalProfile = {
  brandName: 'Elite Hospital',
  teluguName: 'ఎలైట్ హాస్పిటల్',
  tagline: {
    en: 'Caring Hands. Curing Hearts.',
    /** Proposed Telugu adaptation subject to hospital management approval. */
    te: 'ఆప్యాయమైన సంరక్షణ. ఆరోగ్యానికి అండ.',
  },
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  brandAsset: {
    logoSrc: null,
    width: 180,
    height: 48,
    alt: {
      en: 'Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్, తిరుపతి',
    },
    verification: {
      sourceReference: 'Brand asset intake pending management supply',
      verificationStatus: 'pending_review',
      lastVerifiedAt: null,
      verificationNote:
        'Authentic Elite Hospital logo file is not yet available; text-only wordmark is active until supplied.',
    },
  },
  address: {
    line1: "Plot No. 10-14-576/6, Reddy and Reddy's Colony",
    locality: "Reddy and Reddy's Colony",
    city: 'Tirupati',
    state: 'Andhra Pradesh',
    postalCode: '517501',
    country: 'India',
    plusCode: null,
    plusCodeVerified: false,
    directionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Elite+Hospital+Plot+No+10-14-576+6+Reddy+and+Reddys+Colony+Tirupati+Andhra+Pradesh+517501',
    formatted: {
      en: "Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati, Andhra Pradesh – 517501, India.",
      te: 'ప్లాట్ నం. 10-14-576/6, రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి, ఆంధ్రప్రదేశ్ – 517501, భారతదేశం.',
    },
    verification: SUPPLIED_PROVISIONAL_META,
  },
  contact: {
    primaryDisplay: '077998 10077',
    internationalDisplay: '+91 7799810077',
    telHref: 'tel:+917799810077',
    nationalEmergencyNumber: '112',
    emergencyServiceAvailable24Hours: {
      value: false,
      verification: {
        sourceReference: 'Hospital verification policy update (general hours vs ED hours separated)',
        verificationStatus: 'pending_review',
        lastVerifiedAt: null,
        verificationNote:
          'General hospital opening hours do not independently confirm a dedicated 24-hour emergency department. Label 077998 10077 as the general hospital telephone number until confirmed.',
      },
    },
    verification: SUPPLIED_PROVISIONAL_META,
  },
  capacity: {
    totalHospitalBeds: {
      value: 100,
      verification: SUPPLIED_PROVISIONAL_META,
    },
    icuBeds: {
      value: 10,
      verification: SUPPLIED_PROVISIONAL_META,
    },
  },
  opdSchedule: {
    operatingDays: {
      en: 'Monday to Saturday',
      te: 'సోమవారం నుండి శనివారం వరకు',
    },
    operatingDayIndices: [1, 2, 3, 4, 5, 6],
    sessions: [
      {
        id: 'morning',
        label: {
          en: 'Morning OPD',
          te: 'ఉదయం ఓపీడీ',
        },
        startTime24: '09:30',
        endTime24: '13:30',
        displayRange: {
          en: '9:30 AM – 1:30 PM',
          te: 'ఉదయం 9:30 – మధ్యాహ్నం 1:30',
        },
      },
      {
        id: 'evening',
        label: {
          en: 'Evening OPD',
          te: 'సాయంత్రం ఓపీడీ',
        },
        startTime24: '16:00',
        endTime24: '19:30',
        displayRange: {
          en: '4:00 PM – 7:30 PM',
          te: 'సాయంత్రం 4:00 – రాత్రి 7:30',
        },
      },
    ],
    verification: SUPPLIED_PROVISIONAL_META,
  },
  suppliedListings: {
    googleRating: {
      value: 4.7,
      verification: {
        ...SUPPLIED_PROVISIONAL_META,
        verificationNote:
          'Supplied Google listing figure. Excluded from public structured data until independently verified.',
      },
    },
    googleReviewCount: {
      value: 599,
      verification: {
        ...SUPPLIED_PROVISIONAL_META,
        verificationNote:
          'Supplied Google listing figure. Excluded from public structured data until independently verified.',
      },
    },
  },
};
