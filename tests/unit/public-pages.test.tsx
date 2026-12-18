import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { isRouteAvailable } from '@/config/navigation';
import { CENTRAL_FAQ_REPOSITORY, FAQ_CATEGORIES } from '@/content/faqs';
import {
  DRAFT_HEALTH_LIBRARY_TOPICS,
  HEALTH_ARTICLES_REPOSITORY,
} from '@/content/health-library';
import { INSURANCE_ENQUIRY_TOPICS, INSURANCE_PROVIDERS_REPOSITORY } from '@/content/insurance';
import {
  ACCESSIBILITY_DOCUMENT,
  PRIVACY_POLICY_DOCUMENT,
  TERMS_CONDITIONS_DOCUMENT,
} from '@/content/legal';
import {
  ADMISSION_ENQUIRY_POINTS,
  FIRST_VISIT_JOURNEY_STEPS,
  PATIENT_VISIT_CHECKLIST_ITEMS,
} from '@/content/patient-guide';
import { buildEmergencyEscalationReply } from '@/features/chatbot/assistant-policy';
import {
  listPublishedCentralFaqs,
  normalizeFaqSearchQuery,
  searchAndFilterFaqs,
} from '@/features/faqs/faq-search';
import { buildApprovedPublicKnowledgeRecords } from '@/features/knowledge/approved-knowledge';
import {
  CONSENT_COOKIE_CATEGORIES,
  DEFAULT_CONSENT_PREFERENCES,
  getPublishedInsuranceProviders,
  getPublishedJobVacancies,
  isHealthArticleClinicallyReviewed,
  isHealthArticlePublished,
  isLegalDocumentApprovedForProduction,
  toHealthArticlePublicDTO,
} from '@/features/public/publication-policies';
import { sanitizeSafeExternalUrl, stripDangerousHtml } from '@/lib/security/sanitize-rich-text';
import { buildHealthArticleMetadata, buildLegalDocumentMetadata, buildRouteMetadata } from '@/lib/seo/metadata';
import {
  buildHealthArticleStructuredData,
  buildJobPostingStructuredData,
} from '@/lib/seo/structured-data';
import type { PatientExperienceRecord } from '@/types/hospital';
import type {
  HealthArticleRecord,
  InsuranceProviderRecord,
  JobVacancyRecord,
} from '@/types/public-pages';
import { contactEnquirySchema } from '@/validation/contact';
import sitemap from '@/app/sitemap';
import AccessibilityPage, {
  generateMetadata as generateAccessibilityMetadata,
} from '@/app/(public)/accessibility/page';
import AdmissionPage from '@/app/(public)/admission/page';
import CareersPage from '@/app/(public)/careers/page';
import ContactPage from '@/app/(public)/contact/page';
import EmergencyPage from '@/app/(public)/emergency/page';
import FaqPage from '@/app/(public)/faq/page';
import HealthArticlePage, {
  generateMetadata as generateHealthArticlePageMetadata,
} from '@/app/(public)/health-library/[slug]/page';
import HealthLibraryPage from '@/app/(public)/health-library/page';
import InsurancePage from '@/app/(public)/insurance/page';
import OnlineConsultationPage from '@/app/(public)/online-consultation/page';
import HomePage from '@/app/(public)/page';
import PatientExperiencesPage from '@/app/(public)/patient-experiences/page';
import PatientGuidePage from '@/app/(public)/patient-guide/page';
import PrivacyPolicyPage, {
  generateMetadata as generatePrivacyMetadata,
} from '@/app/(public)/privacy-policy/page';
import TermsAndConditionsPage, {
  generateMetadata as generateTermsMetadata,
} from '@/app/(public)/terms-and-conditions/page';
import { CareersPageView } from '@/components/pages/careers-view';
import { HealthArticleDetailView } from '@/components/pages/health-article-detail-view';
import { InsurancePageView } from '@/components/pages/insurance-page-view';
import { PatientExperiencesPageView } from '@/components/pages/patient-experiences-view';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { LanguageProvider } from '@/hooks/use-language';

const notFoundMock = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  notFound: () => notFoundMock(),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

function renderPage(ui: ReactNode, locale: 'en' | 'te' = 'en'): string {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{ui}</GlobalOverlayProvider>
    </LanguageProvider>,
  )
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');
}

describe('Patient Guide, Insurance & Admission Assistance (/patient-guide, /insurance, /admission)', () => {
  it('renders /patient-guide with 6-step journey, honest checklist, and verified links', async () => {
    const html = renderPage(await PatientGuidePage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Everything you need before your visit.');
    expect(FIRST_VISIT_JOURNEY_STEPS).toHaveLength(6);
    for (const step of FIRST_VISIT_JOURNEY_STEPS) {
      expect(html).toContain(step.title.en);
    }
    for (const item of PATIENT_VISIT_CHECKLIST_ITEMS) {
      expect(html).toContain(item.en);
    }
    expect(html.toLowerCase()).not.toContain('aadhaar mandatory');
    expect(html.toLowerCase()).not.toContain('24-hour emergency');
    expect(html).not.toContain('JCPC+HM');
    expect(html).toContain('href="/specialities"');
    expect(html).toContain('href="/doctors"');
    expect(html).toContain('href="/insurance"');
    expect(html).toContain('href="/admission"');
  });

  it('renders /insurance cleanly with zero fabricated insurers and enforces provider publication gates', async () => {
    const html = renderPage(await InsurancePage());
    const lower = html.toLowerCase();

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Clarity before your hospital visit.');
    expect(INSURANCE_PROVIDERS_REPOSITORY).toHaveLength(0);
    expect(lower).not.toContain('star health');
    expect(lower).not.toContain('medi assist');
    expect(lower).not.toContain('aarogyasri');
    expect(lower).not.toContain('ayushman bharat');
    expect(html).toContain(HOSPITAL_CONFIG.contact.primaryDisplay);
    for (const topic of INSURANCE_ENQUIRY_TOPICS) {
      expect(html).toContain(topic.title.en);
    }

    const baseProvider: InsuranceProviderRecord = {
      id: 'ins-1',
      slug: 'sample-provider',
      name: { en: 'Sample Approved Insurer', te: 'నమూనా బీమా సంస్థ' },
      schemeCategory: 'private_insurance',
      cashlessEligibilityNote: {
        en: 'Confirm policy pre-authorisation at billing.',
        te: 'బిల్లింగ్ వద్ద నిర్ధారించుకోండి.',
      },
      reimbursementNote: {
        en: 'Standard itemised hospital bills supplied.',
        te: 'సాధారణ బిల్లులు ఇవ్వబడతాయి.',
      },
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      verificationStatus: 'provisional',
      publicationStatus: 'unpublished',
      lastVerifiedAt: null,
    };

    expect(getPublishedInsuranceProviders([baseProvider])).toHaveLength(0);
    expect(
      getPublishedInsuranceProviders([{ ...baseProvider, publicationStatus: 'published' }]),
    ).toHaveLength(0);

    const published = getPublishedInsuranceProviders([
      {
        ...baseProvider,
        verificationStatus: 'verified',
        publicationStatus: 'published',
      },
    ]);
    expect(published).toHaveLength(1);

    const populatedHtml = renderPage(<InsurancePageView approvedProviders={published} />);
    expect(populatedHtml).toContain('Sample Approved Insurer');
  });

  it('renders /admission distinguishing total capacity from live room availability', async () => {
    const html = renderPage(await AdmissionPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Preparing for a hospital admission.');
    expect(html).toContain(String(HOSPITAL_CONFIG.capacity.totalHospitalBeds.value));
    expect(html).toContain(String(HOSPITAL_CONFIG.capacity.icuBeds.value));
    expect(html).toContain('not current vacant rooms');
    expect(html).toContain('Direct confirmation required before patient transfer');
    for (const point of ADMISSION_ENQUIRY_POINTS) {
      expect(html).toContain(point.en);
    }
  });
});

describe('Contact Page & Non-Medical Enquiry Safety (/contact)', () => {
  it('renders verified address, click-to-call, directions, privacy-first map handling, and runtime unavailable status', async () => {
    const html = renderPage(await ContactPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("We're here to help you plan your visit.");
    expect(html).toContain(HOSPITAL_CONFIG.address.formatted.en);
    expect(html).toContain(HOSPITAL_CONFIG.contact.primaryDisplay);
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain(HOSPITAL_CONFIG.address.directionsUrl);
    expect(html).toContain('View Directions Steps');
    expect(html).toContain('Send a non-medical hospital enquiry');
    expect(html).toContain('Not for medical emergencies');
    expect(html).not.toContain('JCPC+HM');
    expect(html.toLowerCase()).not.toContain('<iframe');
  });

  it('enforces privacy minimisation and blocks Aadhaar, symptoms, and policy IDs in enquiries', () => {
    expect(
      contactEnquirySchema.safeParse({
        fullName: 'Ramesh Kumar',
        telephone: '9848012345',
        email: '',
        category: 'general_hospital_information',
        message: 'Checking general visiting timings.',
        privacyAcknowledged: true,
        locale: 'en',
      }).success,
    ).toBe(true);

    // Rejects Aadhaar numbers
    expect(
      contactEnquirySchema.safeParse({
        fullName: 'Ramesh Kumar',
        telephone: '9848012345',
        category: 'general_hospital_information',
        message: 'My Aadhaar is 1234 5678 9012',
        privacyAcknowledged: true,
      }).success,
    ).toBe(false);

    // Rejects clinical symptoms
    expect(
      contactEnquirySchema.safeParse({
        fullName: 'Ramesh Kumar',
        telephone: '9848012345',
        category: 'consultation_information',
        message: 'Experiencing chest pain since morning',
        privacyAcknowledged: true,
      }).success,
    ).toBe(false);

    // Rejects insurance policy IDs
    expect(
      contactEnquirySchema.safeParse({
        fullName: 'Ramesh Kumar',
        telephone: '9848012345',
        category: 'insurance_and_billing',
        message: 'Check policy number AB1234',
        privacyAcknowledged: true,
      }).success,
    ).toBe(false);

    // Rejects missing privacy acknowledgment
    expect(
      contactEnquirySchema.safeParse({
        fullName: 'Ramesh Kumar',
        telephone: '9848012345',
        category: 'general_hospital_information',
        message: 'Checking timings.',
        privacyAcknowledged: false,
      }).success,
    ).toBe(false);
  });
});

describe('Health Library & Article Governance (/health-library, /health-library/[slug])', () => {
  const validArticleRecord: HealthArticleRecord = {
    id: 'art-valid',
    slug: 'preparing-first-visit-guide',
    title: {
      en: 'Preparing for an Outpatient Hospital Visit',
      te: 'ఆసుపత్రి సందర్శన సన్నద్ధత',
    },
    shortDescription: {
      en: 'Practical checklist for general consultations.',
      te: 'సాధారణ సంప్రదింపు సూచనలు.',
    },
    topicCategory: 'first-visit-preparation',
    sections: [
      {
        id: 'sec-1',
        heading: { en: 'What to bring', te: 'తీసుకురావలసినవి' },
        paragraphs: [
          {
            en: 'Carry prior prescriptions.<script>alert(1)</script>',
            te: 'మునుపటి మందుల చీటీలు తీసుకురండి.',
          },
        ],
      },
    ],
    relatedSpecialitySlugs: ['orthopaedics'],
    relatedTreatmentSlugs: [],
    authorDisplayName: 'Hospital Editorial Team',
    authorRole: 'Patient Education Desk',
    medicalReviewerReference: 'REV-ELITE-01',
    medicalReviewerPublicName: 'Dr. Verified Reviewer',
    sourceReferences: ['Elite Hospital OPD Guidance'],
    estimatedReadingMinutes: 3,
    clinicalReviewStatus: 'approved',
    publicationStatus: 'published',
    publishedAt: '2026-11-20',
    lastMedicallyReviewedAt: '2026-11-22',
    updatedAt: '2026-11-25',
    seo: {
      title: {
        en: 'Outpatient Visit Guide | Elite Hospital Tirupati',
        te: 'సందర్శన మార్గదర్శి | ఎలైట్ హాస్పిటల్',
      },
      description: {
        en: 'Practical visit guide for patients visiting Tirupati.',
        te: 'రోగుల సందర్శన మార్గదర్శి.',
      },
    },
  };

  it('renders /health-library cleanly with draft topics unlinked and non-published', async () => {
    const html = renderPage(await HealthLibraryPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Information for your next hospital visit.');
    expect(HEALTH_ARTICLES_REPOSITORY).toHaveLength(0);
    expect(html).toContain('No clinician-reviewed articles are currently published');
    for (const topic of DRAFT_HEALTH_LIBRARY_TOPICS) {
      expect(html).toContain(topic.title.en);
      expect(html).not.toContain(`href="/health-library/${topic.slug}"`);
    }
  });

  it('enforces clinical review and publication checks on /health-library/[slug] and sanitises HTML', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    expect(
      isHealthArticleClinicallyReviewed({
        ...validArticleRecord,
        clinicalReviewStatus: 'pending_review',
      }),
    ).toBe(false);
    expect(
      isHealthArticleClinicallyReviewed({
        ...validArticleRecord,
        medicalReviewerReference: null,
      }),
    ).toBe(false);
    expect(
      isHealthArticlePublished({
        ...validArticleRecord,
        publicationStatus: 'draft',
      }),
    ).toBe(false);

    const dto = toHealthArticlePublicDTO(validArticleRecord);
    expect(dto).not.toBeNull();
    if (dto) {
      expect(dto.sections[0]?.paragraphs[0]?.en).toBe('Carry prior prescriptions.');
      expect(dto.authorDisplayName).toBe('Hospital Editorial Team');
      expect(dto.medicalReviewerPublicName).toBe('Dr. Verified Reviewer');

      const detailHtml = renderPage(<HealthArticleDetailView article={dto} />);
      expect(detailHtml).toContain('Preparing for an Outpatient Hospital Visit');
      expect(detailHtml).toContain('Hospital Editorial Team');
      expect(detailHtml).toContain('Dr. Verified Reviewer');
      expect(detailHtml).toContain('MedicalWebPage');
      expect(detailHtml).not.toContain('<script>');
      expect(buildHealthArticleStructuredData(dto)?.['@type']).toBe('MedicalWebPage');
      expect(buildHealthArticleMetadata(dto).alternates?.canonical).toBe(
        '/health-library/preparing-first-visit-guide',
      );
    }

    await expect(
      HealthArticlePage({ params: Promise.resolve({ slug: 'unapproved-slug' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFoundMock).toHaveBeenCalledTimes(1);

    const missingMeta = await generateHealthArticlePageMetadata({
      params: Promise.resolve({ slug: 'unapproved-slug' }),
    });
    expect(missingMeta.robots).toEqual({ index: false, follow: false, nocache: true });
  });
});

describe('Patient Experiences, Online Consultations & Careers (/patient-experiences, /online-consultation, /careers)', () => {
  it('renders /patient-experiences with provisional summary, non-guarantee disclaimer, and review gate', async () => {
    const html = renderPage(await PatientExperiencesPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Shared perspectives on care and hospital visits.');
    expect(html).toContain('Individual patient experiences do not imply guaranteed clinical outcomes.');
    expect(html).not.toContain('4.7/5');
    expect(html).not.toContain('599 supplied');
    expect(html).toContain('Provisional');
    expect(html).toContain('No individual patient quotes are published yet');

    const reviews: PatientExperienceRecord[] = [
      {
        id: 'rev-unpermitted',
        excerpt: { en: 'Unpermitted quote text', te: 'అనుమతి లేనిది' },
        reviewerDisplayName: 'Patient A',
        sourceLabel: 'Hospital Visit Feedback',
        permissionStatus: 'pending_permission',
        verification: {
          sourceReference: 'test-fixture',
          verificationStatus: 'verified',
          lastVerifiedAt: null,
        },
      },
      {
        id: 'rev-permitted',
        excerpt: { en: 'Clear reception communication.', te: 'స్పష్టమైన రిసెప్షన్ సహాయం.' },
        reviewerDisplayName: 'Verified Patient',
        sourceLabel: 'Hospital Visit Feedback',
        permissionStatus: 'approved_for_publication',
        verification: {
          sourceReference: 'test-fixture',
          verificationStatus: 'verified',
          lastVerifiedAt: null,
        },
      },
    ];

    const gatedHtml = renderPage(<PatientExperiencesPageView experiences={reviews} />);
    expect(gatedHtml).toContain('Clear reception communication.');
    expect(gatedHtml).not.toContain('Unpermitted quote text');
  });

  it('renders /online-consultation with honest enquiry-only limitations and no live video claims', async () => {
    const html = renderPage(await OnlineConsultationPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Enquire about consultation options.');
    expect(html).toContain('Enquiry Preference Only');
    expect(html).toContain(
      'Live video consultations, remote prescribing, and online payments are not hosted on this website.',
    );
    expect(html).toContain('Call');
  });

  it('renders /careers honestly when empty and excludes closed/unpublished jobs from JobPosting schema', async () => {
    const html = renderPage(await CareersPage());
    const lower = html.toLowerCase();

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Explore opportunities at Elite Hospital.');
    expect(html).toContain(
      'Current vacancy information is not available on this website. Please contact the hospital for recruitment-related enquiries.',
    );
    expect(html).not.toContain('"@type":"JobPosting"');
    expect(lower).not.toContain('hr@');
    expect(lower).not.toContain('upload resume');

    const baseJob: JobVacancyRecord = {
      id: 'job-1',
      slug: 'staff-nurse-tirupati',
      title: { en: 'Registered Staff Nurse', te: 'రిజిస్టర్డ్ స్టాఫ్ నర్స్' },
      department: { en: 'Nursing Care', te: 'నర్సింగ్' },
      employmentType: 'full_time',
      location: { en: 'Tirupati, Andhra Pradesh', te: 'తిరుపతి' },
      description: {
        en: 'Hospital inpatient ward coordination.',
        te: 'వార్డ్ సంరక్షణ.',
      },
      qualificationRequirements: [{ en: 'B.Sc Nursing / GNM', te: 'బి.ఎస్సీ నర్సింగ్' }],
      applicationInstructions: {
        en: 'Call hospital reception for recruitment enquiry.',
        te: 'రిసెప్షన్‌కు కాల్ చేయండి.',
      },
      applicationDeadline: null,
      publicationStatus: 'unpublished',
      vacancyStatus: 'closed',
      createdAt: '2026-11-25',
      updatedAt: '2026-11-25',
    };

    expect(getPublishedJobVacancies([baseJob])).toHaveLength(0);
    expect(
      getPublishedJobVacancies([{ ...baseJob, publicationStatus: 'published' }]),
    ).toHaveLength(0);

    const openJobs = getPublishedJobVacancies([
      { ...baseJob, publicationStatus: 'published', vacancyStatus: 'open' },
    ]);
    expect(openJobs).toHaveLength(1);
    expect(buildJobPostingStructuredData(openJobs[0])?.['@type']).toBe('JobPosting');

    const jobHtml = renderPage(<CareersPageView vacancies={openJobs} />);
    expect(jobHtml).toContain('Registered Staff Nurse');
    expect(jobHtml).toContain('JobPosting');
  });
});

describe('Central FAQ Search, Category Filtering & Multilingual Support (/faq)', () => {
  it('supports all 10 FAQ categories, English & Telugu search, and single source consistency', async () => {
    expect(FAQ_CATEGORIES).toHaveLength(10);
    const publishedFaqs = listPublishedCentralFaqs();
    expect(publishedFaqs.length).toBeGreaterThanOrEqual(CENTRAL_FAQ_REPOSITORY.length);

    expect(normalizeFaqSearchQuery('<script>alert(1)</script>  OPD  ')).toBe('opd');

    const opdResults = searchAndFilterFaqs(publishedFaqs, 'OPD', 'general-hospital');
    expect(opdResults.length).toBeGreaterThan(0);

    const teluguResults = searchAndFilterFaqs(publishedFaqs, 'రిసెప్షన్', 'all');
    expect(teluguResults.length).toBeGreaterThan(0);

    const html = renderPage(await FaqPage());
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Answers to your hospital questions.');
    for (const cat of FAQ_CATEGORIES) {
      expect(html).toContain(cat.label.en);
    }

    const teHtml = renderPage(await FaqPage(), 'te');
    expect(teHtml).toContain('మీ ఆసుపత్రి సందేహాలకు సమాధానాలు.');
    expect(teHtml).toContain('ప్రశ్నలు కనిపించాయి');
  });
});

describe('Legal Documents, Consent Architecture & Accessibility (/privacy-policy, /terms-and-conditions, /accessibility)', () => {
  it('renders draft legal notices with noindex metadata and rejects premature approval flags', async () => {
    expect(isLegalDocumentApprovedForProduction(PRIVACY_POLICY_DOCUMENT)).toBe(false);
    expect(isLegalDocumentApprovedForProduction(TERMS_CONDITIONS_DOCUMENT)).toBe(false);
    expect(isLegalDocumentApprovedForProduction(ACCESSIBILITY_DOCUMENT)).toBe(false);

    expect(
      isLegalDocumentApprovedForProduction({
        ...PRIVACY_POLICY_DOCUMENT,
        draftStatus: 'final',
        legalReviewStatus: 'approved',
        hospitalApprovalStatus: 'approved',
        effectiveDate: '2026-12-01',
        reviewerReference: 'LEG-ELITE-01',
      }),
    ).toBe(true);

    const privacyMeta = await generatePrivacyMetadata();
    const termsMeta = await generateTermsMetadata();
    const a11yMeta = await generateAccessibilityMetadata();

    expect(privacyMeta.robots).toEqual({ index: false, follow: false, nocache: true });
    expect(termsMeta.robots).toEqual({ index: false, follow: false, nocache: true });
    expect(a11yMeta.title).toContain('Accessibility');

    const privacyHtml = renderPage(await PrivacyPolicyPage());
    expect(privacyHtml.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(privacyHtml).toContain('Draft Pending Approval');
    expect(privacyHtml).toContain('Effective date: Pending management sign-off');
    expect(privacyHtml).toContain('Digital Personal Data Protection Act, 2023');

    const termsHtml = renderPage(await TermsAndConditionsPage());
    expect(termsHtml.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(termsHtml).toContain('Draft Document Notice');

    const a11yHtml = renderPage(await AccessibilityPage());
    expect(a11yHtml.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(a11yHtml).toContain('Making hospital information easier to access.');
    expect(a11yHtml).toContain('WCAG 2.2 Level AA as its design target');
    expect(a11yHtml.toLowerCase()).not.toContain('wheelchair ramp');
    expect(a11yHtml.toLowerCase()).not.toContain('certified wcag');
  });

  it('keeps optional consent categories disabled by default and never blocks /emergency access', async () => {
    expect(DEFAULT_CONSENT_PREFERENCES).toEqual({
      version: 'draft-v1.0',
      essential: true,
      preferences: false,
      analytics: false,
      updatedAt: null,
    });
    expect(CONSENT_COOKIE_CATEGORIES.find((c) => c.key === 'analytics')?.defaultEnabled).toBe(false);

    const emergencyHtml = renderPage(await EmergencyPage());
    expect(emergencyHtml.toLowerCase()).not.toContain('accept cookies');
    expect(emergencyHtml).toContain('112');
  });
});

describe('Security, Approved Knowledge, Sitemap & Integration Checks', () => {
  it('sanitises untrusted strings/URLs and distinguishes 112 emergency vs general hospital phone', () => {
    expect(stripDangerousHtml('<img src=x onerror=alert(1)>Hello<b>World</b>')).toBe(
      'HelloWorld',
    );
    expect(sanitizeSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeSafeExternalUrl('https://elitehospital.example/guide')).toBe(
      'https://elitehospital.example/guide',
    );

    const reply = buildEmergencyEscalationReply('en');
    expect(reply).toContain('112');
    expect(reply).toContain('077998 10077');
    expect(reply.toLowerCase()).toContain('general hospital phone');
  });

  it('builds Approved Knowledge records strictly from published public content without private leaks', () => {
    const records = buildApprovedPublicKnowledgeRecords();
    const serialized = JSON.stringify(records).toLowerCase();

    expect(records.length).toBeGreaterThan(10);
    expect(serialized).not.toContain('privatephonenumber');
    expect(serialized).not.toContain('privateemail');
    expect(serialized).not.toContain('preparing-first-orthopaedic-consultation');
    expect(serialized).not.toContain('draft-1.0');
  });

  it('activates all Prompt 09 routes, excludes draft legal pages from sitemap, and connects homepage pathways', async () => {
    expect(isRouteAvailable('patientGuide')).toBe(true);
    expect(isRouteAvailable('admission')).toBe(true);
    expect(isRouteAvailable('insurance')).toBe(true);
    expect(isRouteAvailable('patientExperiences')).toBe(true);
    expect(isRouteAvailable('healthLibrary')).toBe(true);
    expect(isRouteAvailable('onlineConsultation')).toBe(true);
    expect(isRouteAvailable('contact')).toBe(true);
    expect(isRouteAvailable('faq')).toBe(true);
    expect(isRouteAvailable('careers')).toBe(true);
    expect(isRouteAvailable('accessibility')).toBe(true);
    expect(isRouteAvailable('privacy')).toBe(true);
    expect(isRouteAvailable('terms')).toBe(true);

    expect(buildRouteMetadata({ routeKey: 'contact' }).title).toBe(
      'Contact Elite Hospital | Tirupati',
    );
    expect(buildLegalDocumentMetadata(PRIVACY_POLICY_DOCUMENT, 'privacy').robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    });

    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    const urls = (await sitemap()).map((item) => item.url);

    expect(urls).toContain('https://elitehospital.example/patient-guide');
    expect(urls).toContain('https://elitehospital.example/admission');
    expect(urls).toContain('https://elitehospital.example/insurance');
    expect(urls).toContain('https://elitehospital.example/patient-experiences');
    expect(urls).toContain('https://elitehospital.example/health-library');
    expect(urls).toContain('https://elitehospital.example/online-consultation');
    expect(urls).toContain('https://elitehospital.example/contact');
    expect(urls).toContain('https://elitehospital.example/faq');
    expect(urls).toContain('https://elitehospital.example/careers');
    expect(urls).toContain('https://elitehospital.example/accessibility');

    expect(urls).not.toContain('https://elitehospital.example/privacy-policy');
    expect(urls).not.toContain('https://elitehospital.example/terms-and-conditions');
    expect(urls).toContain('https://elitehospital.example/appointments');

    const homeHtml = renderPage(await HomePage());
    expect(homeHtml).toContain('href="/admission"');
    expect(homeHtml).toContain('href="/insurance"');
    expect(homeHtml).toContain('href="/faq"');
    expect(homeHtml).toContain('href="/patient-experiences"');
  });
});
