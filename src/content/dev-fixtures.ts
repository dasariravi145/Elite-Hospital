import type {
  ConsultantProfileRecord,
  PatientExperienceRecord,
} from '@/types/hospital';

/**
 * STRICTLY DEVELOPMENT-ONLY TEST FIXTURES (`isTestFixture: true`).
 * Never represent real Elite Hospital doctors or real patient reviews,
 * and are programmatically blocked from public/production rendering.
 */
export const DEV_ONLY_CONSULTANT_FIXTURE: ConsultantProfileRecord = {
  id: 'fixture-consultant-01',
  slug: 'sample-orthopaedic-consultant',
  fullName: 'Dr. Sample Consultant (Test Fixture)',
  designation: {
    en: 'Sample Orthopaedic Designation · Test Data',
    te: 'నమూనా వైద్య నిపుణులు · టెస్ట్ డేటా',
  },
  qualifications: 'Sample Qualification (Unverified Test Fixture)',
  specialitySlug: 'orthopaedics',
  languagesSpoken: ['en', 'te'],
  consultationScheduleSummary: {
    en: 'Sample Schedule (Test Fixture Only)',
    te: 'నమూనా ఓపీడీ వేళలు (టెస్ట్ డేటా మాత్రమే)',
  },
  verification: {
    sourceReference: 'Private UI design system test fixture',
    verificationStatus: 'pending_review',
    lastVerifiedAt: null,
  },
  isTestFixture: true,
};

export const DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE: PatientExperienceRecord = {
  id: 'fixture-review-01',
  excerpt: {
    en: 'Sample editorial patient experience layout for design system spacing review only.',
    te: 'డిజైన్ సిస్టమ్ పరీక్ష కోసం మాత్రమే నమూనా రోగి అనుభవ పాఠ్యం.',
  },
  reviewerDisplayName: 'Sample Reviewer (Test Fixture)',
  sourceLabel: 'Internal Design Preview Fixture',
  permissionStatus: 'pending_permission',
  verification: {
    sourceReference: 'Private UI design system test fixture',
    verificationStatus: 'pending_review',
    lastVerifiedAt: null,
  },
  isTestFixture: true,
};
