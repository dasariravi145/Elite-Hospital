import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  CONSULTANT_CONTENT_REPOSITORY,
  CONSULTANT_SCHEDULE_EXCEPTIONS,
  CONSULTANT_SCHEDULE_RULES,
  DOCTOR_DIRECTORY_FAQS,
} from '@/content/consultants';
import { VERIFIED_CONSULTANTS } from '@/content/homepage';
import {
  formatConsultationFeeMinorUnits,
  isConsultantApprovedAndPublished,
  toConsultantPublicDTO,
} from '@/features/consultants/consultant-publication-policy';
import {
  getIstDayOfWeek,
  resolveConsultantAvailability,
} from '@/features/consultants/consultant-schedule-policy';
import {
  filterConsultants,
  getAvailableConsultantFilterMetadata,
  normalizeConsultantSearchQuery,
  searchPublishedConsultants,
  sortConsultants,
} from '@/features/consultants/consultant-search';
import { buildConsultantMetadata, buildRouteMetadata } from '@/lib/seo/metadata';
import { buildPhysicianStructuredData } from '@/lib/seo/structured-data';
import {
  checkAppointmentRequestEligibility,
  createAppointmentBookingHandoffUrl,
  getPublishedConsultantBySlug,
  getPublishedConsultantsBySpeciality,
  getRelatedConsultants,
  listPublishedConsultants,
} from '@/services/consultant-service';
import type {
  ConsultantDomainRecord,
  ConsultantPublicDTO,
  ConsultantScheduleException,
  ConsultantScheduleRule,
} from '@/types/consultants';
import sitemap from '@/app/sitemap';
import HomePage from '@/app/(public)/page';
import DoctorsPage from '@/app/(public)/doctors/page';
import DoctorDetailPage, {
  generateMetadata as generateDoctorMetadata,
  generateStaticParams,
} from '@/app/(public)/doctors/[slug]/page';
import SpecialityDetailPage from '@/app/(public)/specialities/[slug]/page';
import { ConsultantAvailabilityPanel } from '@/components/doctors/consultant-availability-panel';
import { ConsultantPortrait } from '@/components/doctors/consultant-portrait';
import { ConsultantDetailView } from '@/components/pages/consultant-detail-view';
import { DoctorsDirectoryView } from '@/components/pages/doctors-directory-view';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { LanguageProvider } from '@/hooks/use-language';

const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/doctors',
  notFound: () => mockNotFound(),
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

vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    priority: _priority,
    onError: _onError,
    ...props
  }: {
    src: string;
    alt: string;
    priority?: boolean;
    onError?: () => void;
    [key: string]: unknown;
  }) => <img src={src} alt={alt} {...props} />,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function renderPage(node: ReactNode, locale: 'en' | 'te' = 'en'): string {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{node}</GlobalOverlayProvider>
    </LanguageProvider>,
  ).replace(/&#x27;/g, "'");
}

/**
 * Isolated test-only factory mimicking verified management records for unit testing.
 * Never published or included inside production repository content.
 */
function createIsolatedVerifiedTestConsultant(
  overrides: Partial<ConsultantDomainRecord> = {},
): ConsultantDomainRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'test-fixture-arjun-orthopaedics',
    fullName: 'Arjun Kumar (Test Fixture)',
    approvedTitle: 'Dr.',
    designation: {
      en: 'Consultant Orthopaedic Specialist (Test Fixture)',
      te: 'ఆర్థోపెడిక్ నిపుణులు (టెస్ట్ డేటా)',
    },
    primarySpecialitySlug: 'orthopaedics',
    additionalSpecialitySlugs: ['physiotherapy'],
    qualifications: [
      {
        degreeName: 'MBBS',
        institution: 'Test Medical College',
        completionYear: 2012,
        approvedForPublic: true,
        verificationStatus: 'verified',
      },
      {
        degreeName: 'MS (Orthopaedics)',
        institution: 'Test Postgraduate Institute',
        completionYear: 2016,
        approvedForPublic: true,
        verificationStatus: 'verified',
      },
      {
        degreeName: 'Unapproved Draft Fellowship',
        approvedForPublic: false,
        verificationStatus: 'pending_review',
      },
    ],
    qualificationsSummary: 'MBBS, MS (Orthopaedics)',
    registration: {
      registrationNumber: 'TEST-APMC-00001',
      registrationAuthority: 'Test Medical Council',
      publicVerificationReference: 'REG-CHECK-001',
      verificationStatus: 'verified',
      lastVerifiedAt: '2026-11-20',
      displayApproved: true,
    },
    biography: {
      en: 'Factual test consultant profile focused on bone and joint OPD consultations.',
      te: 'ఎముకలు మరియు కీళ్ల ఓపీడీ సంప్రదింపుల నమూనా ప్రొఫైల్.',
    },
    clinicalInterests: [
      { en: 'Joint mobility assessment', te: 'కీళ్ల కదలికల పరీక్ష' },
    ],
    verifiedYearsOfExperience: 8,
    languagesSpoken: ['en', 'te'],
    portraitAssetId: 'img-consultant-portrait-template',
    consultationTypes: ['in_person', 'follow_up'],
    consultationFees: [
      {
        amountMinorUnits: 50000, // ₹500
        currency: 'INR',
        consultationType: 'in_person',
        approvalStatus: 'approved',
        effectiveDate: '2026-11-01',
        displayApproved: true,
      },
    ],
    generalConsultationSchedule: {
      en: 'Monday to Saturday, Morning OPD (confirm with reception)',
      te: 'సోమవారం నుండి శనివారం ఉదయం ఓపీడీ (రిసెప్షన్ నిర్ధారణ అవసరం)',
    },
    availabilityStatus: 'general_schedule_available',
    appointmentRequestEligible: true,
    onlineConsultationEligible: false,
    displayOrder: 1,
    isActive: true,
    verificationState: 'verified',
    publicationState: 'published',
    approvals: {
      identityApproved: true,
      hospitalAssociationApproved: true,
      qualificationsApproved: true,
      designationApproved: true,
      specialityApproved: true,
      registrationApproved: true,
      portraitConsentApproved: true,
      biographyApproved: true,
      scheduleApproved: true,
      feeApproved: true,
    },
    adminMetadata: {
      privatePhoneNumber: '+919999988888',
      privateEmail: 'private-doc@example.org',
      residentialAddressNote: 'PRIVATE_STREET_ADDRESS_DO_NOT_EXPOSE',
      registrationDocumentRef: 's3://private-docs/reg-scan.pdf',
      internalVerificationNotes: 'INTERNAL_ADMIN_NOTE_XYZ',
      internalSourceReferences: ['Internal HR sheet'],
      verifiedByStaffId: 'staff-uuid-01',
      lastVerifiedAt: '2026-11-20',
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-20T00:00:00Z',
    },
    isTestFixture: false,
    ...overrides,
  };
}

describe('Production repository governance & empty directory safety', () => {
  it('keeps production consultant repository strictly empty and blocks fictional doctor publication', async () => {
    expect(CONSULTANT_CONTENT_REPOSITORY).toHaveLength(0);
    expect(CONSULTANT_SCHEDULE_RULES).toHaveLength(0);
    expect(CONSULTANT_SCHEDULE_EXCEPTIONS).toHaveLength(0);
    expect(listPublishedConsultants()).toHaveLength(0);
    expect(VERIFIED_CONSULTANTS).toHaveLength(0);
    expect(await generateStaticParams()).toEqual([]);
  });

  it('renders /doctors directory with single H1, intentional empty state, OPD timings, and FAQs', async () => {
    const html = renderPage(await DoctorsPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('OUR CONSULTANTS');
    expect(html).toContain('Meet the people behind your care.');
    expect(html).toContain('Let us help you find the right consultant.');
    expect(html).toContain(
      'For current consultant names, availability and consultation timings, please speak to the Elite Hospital reception team.',
    );
    expect(html).toContain('Not sure whom to consult?');
    expect(html).toContain('Individual consultant timings may vary. Please confirm availability before your visit.');
    expect(html).toContain('9:30 AM – 1:30 PM');
    expect(html).toContain('4:00 PM – 7:30 PM');
    expect(html).toContain(HOSPITAL_CONFIG.contact.primaryDisplay);
    expect(html).toContain('href="/specialities"');
    expect(html).toContain('href="/specialities/orthopaedics"');
    expect(html).not.toContain('Dr. ');
    expect(html).not.toContain('<img');
    expect(html.toLowerCase()).not.toContain('missing image');
    expect(html.toLowerCase()).not.toMatch(/placeholder\s*(?:image|text|only)/);
    expect(html.toLowerCase()).not.toContain('best doctor');
    expect(html.toLowerCase()).not.toContain('top specialist');

    // FAQ accessibility attributes and suggested directory questions
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-controls=');
    expect(html).toContain('role="region"');
    for (const faq of DOCTOR_DIRECTORY_FAQS) {
      expect(html).toContain(faq.question.en);
    }

    const teHtml = renderPage(await DoctorsPage(), 'te');
    expect(teHtml).toContain('మీ వైద్య సంరక్షణ వెనుక ఉన్న నిపుణులు.');
    expect(teHtml).toContain('వైద్య విభాగాలను చూడండి');
  });

  it('calls notFound() and emits noindex for unknown or invalid /doctors/[slug] requests', async () => {
    expect(getPublishedConsultantBySlug('unknown-consultant')).toBeUndefined();
    expect(getPublishedConsultantBySlug('../admin')).toBeUndefined();

    await expect(
      DoctorDetailPage({ params: Promise.resolve({ slug: 'unknown-consultant' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);

    const missingMeta = await generateDoctorMetadata({
      params: Promise.resolve({ slug: 'unknown-consultant' }),
    });
    expect(missingMeta.robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    });
  });
});

describe('Publication policy, DTO redaction, portrait gating & fee rules', () => {
  it('excludes draft, pending verification, unpublished, archived, inactive, and test-fixture consultants', () => {
    const valid = createIsolatedVerifiedTestConsultant();
    const draft = createIsolatedVerifiedTestConsultant({ verificationState: 'draft' });
    const pending = createIsolatedVerifiedTestConsultant({
      verificationState: 'pending_verification',
    });
    const unpublished = createIsolatedVerifiedTestConsultant({
      publicationState: 'unpublished',
    });
    const archived = createIsolatedVerifiedTestConsultant({
      publicationState: 'archived',
    });
    const inactive = createIsolatedVerifiedTestConsultant({ isActive: false });
    const missingIdentity = createIsolatedVerifiedTestConsultant({
      approvals: { ...valid.approvals, identityApproved: false },
    });
    const testFlagged = createIsolatedVerifiedTestConsultant({ isTestFixture: true });

    expect(isConsultantApprovedAndPublished(valid)).toBe(true);
    expect(isConsultantApprovedAndPublished(draft)).toBe(false);
    expect(isConsultantApprovedAndPublished(pending)).toBe(false);
    expect(isConsultantApprovedAndPublished(unpublished)).toBe(false);
    expect(isConsultantApprovedAndPublished(archived)).toBe(false);
    expect(isConsultantApprovedAndPublished(inactive)).toBe(false);
    expect(isConsultantApprovedAndPublished(missingIdentity)).toBe(false);
    expect(isConsultantApprovedAndPublished(testFlagged)).toBe(false);

    const publishedList = listPublishedConsultants([
      valid,
      draft,
      pending,
      unpublished,
      archived,
      inactive,
      missingIdentity,
      testFlagged,
    ]);
    expect(publishedList).toHaveLength(1);
    expect(publishedList[0]?.slug).toBe(valid.slug);
  });

  it('redacts private admin fields, unapproved qualifications, registration numbers, and unconsented portraits', () => {
    const unconsentedRecord = createIsolatedVerifiedTestConsultant({
      registration: {
        registrationNumber: 'SECRET-REG-999',
        registrationAuthority: 'Test Council',
        verificationStatus: 'verified',
        lastVerifiedAt: '2026-11-20',
        displayApproved: false,
      },
      approvals: {
        identityApproved: true,
        hospitalAssociationApproved: true,
        qualificationsApproved: true,
        designationApproved: true,
        specialityApproved: true,
        registrationApproved: false,
        portraitConsentApproved: false,
        biographyApproved: false,
        scheduleApproved: true,
        feeApproved: false,
      },
    });

    const dto = toConsultantPublicDTO(unconsentedRecord);
    expect(dto).not.toBeNull();
    if (!dto) {
      return;
    }

    const dtoSerialized = JSON.stringify(dto);
    expect(dtoSerialized).not.toContain('privatePhoneNumber');
    expect(dtoSerialized).not.toContain('+919999988888');
    expect(dtoSerialized).not.toContain('private-doc@example.org');
    expect(dtoSerialized).not.toContain('INTERNAL_ADMIN_NOTE_XYZ');
    expect(dtoSerialized).not.toContain('registrationDocumentRef');
    expect(dtoSerialized).not.toContain('SECRET-REG-999');
    expect(dto.portraitAssetId).toBeUndefined();
    expect(dto.registration).toBeUndefined();
    expect(dto.biography).toBeUndefined();
    expect(dto.approvedFees).toEqual([]);
    expect(dto.qualifications.map((q) => q.degreeName)).toEqual([
      'MBBS',
      'MS (Orthopaedics)',
    ]);
  });

  it('formats approved minor-unit INR fees and handles unknown/zero fees safely', () => {
    expect(formatConsultationFeeMinorUnits(50000)).toBe('₹500');
    expect(formatConsultationFeeMinorUnits(75000)).toBe('₹750');
    expect(formatConsultationFeeMinorUnits(0)).toBeNull();
    expect(formatConsultationFeeMinorUnits(undefined)).toBeNull();
    expect(formatConsultationFeeMinorUnits(-100)).toBeNull();
  });

  it('renders monogram portrait fallback when portrait photo is unavailable without leaking placeholder jargon', () => {
    const valid = createIsolatedVerifiedTestConsultant();
    const dto = toConsultantPublicDTO(valid);
    expect(dto).not.toBeNull();
    if (!dto) {
      return;
    }

    const portraitHtml = renderPage(<ConsultantPortrait consultant={dto} />);
    expect(portraitHtml).not.toContain('<img');
    expect(portraitHtml).toContain('AK');
    expect(portraitHtml).toContain(dto.displayName);
    expect(portraitHtml.toLowerCase()).not.toContain('missing image');
    expect(portraitHtml.toLowerCase()).not.toContain('placeholder');
  });
});

describe('Deterministic search, multi-filter, language filtering & neutral sorting', () => {
  it('supports English & Telugu search, speciality multi-filtering, language filtering, and A-Z sorting', () => {
    const orthoDoc = createIsolatedVerifiedTestConsultant({
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'test-arjun-ortho',
      fullName: 'Arjun Kumar (Test)',
      displayOrder: 2,
      primarySpecialitySlug: 'orthopaedics',
      languagesSpoken: ['en', 'te'],
      consultationTypes: ['in_person', 'follow_up'],
    });
    const dermDoc = createIsolatedVerifiedTestConsultant({
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'test-bhavana-derm',
      fullName: 'Bhavana Devi (Test)',
      displayOrder: 1,
      primarySpecialitySlug: 'dermatology',
      additionalSpecialitySlugs: [],
      qualificationsSummary: 'MBBS, MD (Dermatology)',
      qualifications: [
        { degreeName: 'MBBS', approvedForPublic: true, verificationStatus: 'verified' },
        { degreeName: 'MD (Dermatology)', approvedForPublic: true, verificationStatus: 'verified' },
      ],
      clinicalInterests: [{ en: 'General skin care consultation', te: 'సాధారణ చర్మ సంరక్షణ' }],
      languagesSpoken: ['en'],
      consultationTypes: ['in_person'],
    });

    const dtos = listPublishedConsultants([orthoDoc, dermDoc]);
    expect(dtos).toHaveLength(2);
    // Display order places Bhavana (1) before Arjun (2)
    expect(dtos.map((d) => d.slug)).toEqual(['test-bhavana-derm', 'test-arjun-ortho']);

    expect(normalizeConsultantSearchQuery('  ఎముకలు   Orthopaedics  ')).toBe(
      'ఎముకలు orthopaedics',
    );
    expect(searchPublishedConsultants(dtos, 'arjun')).toHaveLength(1);
    expect(searchPublishedConsultants(dtos, 'చర్మ సంరక్షణ')).toHaveLength(1);
    expect(searchPublishedConsultants(dtos, 'chest pain')).toHaveLength(0);

    expect(
      filterConsultants(dtos, { specialitySlugs: ['dermatology'] }).map((d) => d.slug),
    ).toEqual(['test-bhavana-derm']);
    expect(
      filterConsultants(dtos, { specialitySlugs: ['orthopaedics', 'dermatology'] }),
    ).toHaveLength(2);
    expect(
      filterConsultants(dtos, { language: 'te' }).map((d) => d.slug),
    ).toEqual(['test-arjun-ortho']);

    const meta = getAvailableConsultantFilterMetadata(dtos);
    expect(meta.languages).toEqual(['en', 'te']);
    expect(meta.hasMeaningfulAdvancedFilters).toBe(true);

    expect(sortConsultants(dtos, 'name_asc').map((d) => d.slug)).toEqual([
      'test-arjun-ortho',
      'test-bhavana-derm',
    ]);
    expect(sortConsultants(dtos, 'name_desc').map((d) => d.slug)).toEqual([
      'test-bhavana-derm',
      'test-arjun-ortho',
    ]);
  });

  it('renders interactive directory grid and conditional filters/sorting strictly when meaningful', () => {
    const doc = toConsultantPublicDTO(createIsolatedVerifiedTestConsultant());
    const secondDoc = toConsultantPublicDTO(
      createIsolatedVerifiedTestConsultant({
        id: '66666666-6666-4666-8666-666666666666',
        slug: 'test-bhavana-derm',
        fullName: 'Bhavana Devi (Test)',
        primarySpecialitySlug: 'dermatology',
        displayOrder: 2,
      }),
    );
    expect(doc).not.toBeNull();
    expect(secondDoc).not.toBeNull();
    if (!doc || !secondDoc) {
      return;
    }

    const singleHtml = renderPage(
      <DoctorsDirectoryView initialConsultants={[doc]} scheduleRules={[]} />,
    );
    expect(singleHtml).toContain(doc.displayName);
    expect(singleHtml).toContain(`href="/doctors/${doc.slug}"`);
    expect(singleHtml).toContain('Showing 1 of 1 verified consultants');
    expect(singleHtml).toContain('(1)');
    expect(singleHtml).not.toContain('Sort Directory');

    const multiHtml = renderPage(
      <DoctorsDirectoryView initialConsultants={[doc, secondDoc]} scheduleRules={[]} />,
    );
    expect(multiHtml).toContain('Sort Directory');
    expect(multiHtml).toContain('Consultant Name (A–Z)');
    expect(multiHtml).toContain('Consultant Name (Z–A)');
    expect(multiHtml).toContain('All approved languages');
  });
});

describe('Asia/Kolkata schedules, exception precedence & appointment eligibility', () => {
  it('resolves IST weekdays and enforces holiday & leave exception precedence over recurring schedules', () => {
    const docDto = toConsultantPublicDTO(
      createIsolatedVerifiedTestConsultant({ onlineConsultationEligible: false }),
    );
    expect(docDto).not.toBeNull();
    if (!docDto) {
      return;
    }

    const mondayRule: ConsultantScheduleRule = {
      id: 'rule-mon-am',
      consultantId: docDto.id,
      dayOfWeek: 1, // Monday
      sessionType: 'morning',
      startTime24: '10:00',
      endTime24: '13:00',
      effectiveStartDate: '2026-11-01',
      effectiveEndDate: null,
      isActive: true,
      approvalStatus: 'approved',
      timezone: 'Asia/Kolkata',
      consultationType: 'in_person',
    };

    const leaveException: ConsultantScheduleException = {
      id: 'exc-leave-mon',
      consultantId: docDto.id,
      exceptionDate: '2026-11-30', // Monday
      kind: 'consultant_leave',
      sessionType: 'all',
      isActive: true,
      approvalStatus: 'approved',
    };

    const hospitalHoliday: ConsultantScheduleException = {
      id: 'exc-holiday-tue',
      consultantId: null,
      exceptionDate: '2026-12-01',
      kind: 'hospital_holiday',
      sessionType: 'all',
      isActive: true,
      approvalStatus: 'approved',
    };

    expect(getIstDayOfWeek('2026-11-29')).toBe(7); // Sunday
    expect(getIstDayOfWeek('2026-11-30')).toBe(1); // Monday

    // Sunday blocked
    const sundayResult = resolveConsultantAvailability({
      consultant: docDto,
      preferredDate: '2026-11-29',
      preferredSession: 'morning',
      scheduleRules: [mondayRule],
    });
    expect(sundayResult.state).toBe('temporarily_unavailable');
    expect(sundayResult.canRequestAppointment).toBe(false);

    // No schedule rules -> honest pending confirmation state (never fabricated slot)
    const unknownScheduleResult = resolveConsultantAvailability({
      consultant: docDto,
      preferredDate: '2026-11-30',
      preferredSession: 'morning',
      scheduleRules: [],
    });
    expect(unknownScheduleResult.state).toBe('schedule_pending_confirmation');

    // Recurring Monday rule active
    const recurringResult = resolveConsultantAvailability({
      consultant: docDto,
      preferredDate: '2026-11-30',
      preferredSession: 'morning',
      scheduleRules: [mondayRule],
    });
    expect(recurringResult.state).toBe('general_schedule_available');
    expect(recurringResult.effectiveWindowLabel).toBe('10:00 – 13:00 IST');

    // Consultant leave overrides recurring Monday rule
    const leaveResult = resolveConsultantAvailability({
      consultant: docDto,
      preferredDate: '2026-11-30',
      preferredSession: 'morning',
      scheduleRules: [mondayRule],
      scheduleExceptions: [leaveException],
    });
    expect(leaveResult.state).toBe('temporarily_unavailable');
    expect(leaveResult.canRequestAppointment).toBe(false);

    // Hospital holiday override
    const holidayResult = resolveConsultantAvailability({
      consultant: docDto,
      preferredDate: '2026-12-01',
      preferredSession: 'morning',
      scheduleRules: [mondayRule],
      scheduleExceptions: [hospitalHoliday],
    });
    expect(holidayResult.state).toBe('temporarily_unavailable');

    // Disallowed online consultation rejected
    const onlineDisallowed = resolveConsultantAvailability({
      consultant: docDto,
      preferredDate: '2026-11-30',
      preferredSession: 'morning',
      consultationType: 'online',
      scheduleRules: [mondayRule],
    });
    expect(onlineDisallowed.canRequestAppointment).toBe(false);
  });

  it('validates appointment eligibility and builds PII-free appointment handoff URLs', () => {
    const activeDoc = createIsolatedVerifiedTestConsultant();
    const ineligibleDoc = createIsolatedVerifiedTestConsultant({
      id: '33333333-3333-4333-8333-333333333333',
      slug: 'test-disabled-booking',
      appointmentRequestEligible: false,
    });
    const inactiveDoc = createIsolatedVerifiedTestConsultant({
      id: '44444444-4444-4444-8444-444444444444',
      slug: 'test-inactive-doc',
      isActive: false,
    });

    const repo = [activeDoc, ineligibleDoc, inactiveDoc];

    expect(
      checkAppointmentRequestEligibility(activeDoc.id, 'orthopaedics', 'in_person', repo)
        .eligible,
    ).toBe(true);
    expect(
      checkAppointmentRequestEligibility(activeDoc.id, 'dermatology', 'in_person', repo)
        .eligible,
    ).toBe(false);
    expect(
      checkAppointmentRequestEligibility(activeDoc.id, 'orthopaedics', 'online', repo)
        .eligible,
    ).toBe(false);
    expect(
      checkAppointmentRequestEligibility(ineligibleDoc.id, 'orthopaedics', 'in_person', repo)
        .eligible,
    ).toBe(false);
    expect(
      checkAppointmentRequestEligibility(inactiveDoc.id, 'orthopaedics', 'in_person', repo)
        .eligible,
    ).toBe(false);

    const url = createAppointmentBookingHandoffUrl({
      consultantId: activeDoc.id,
      specialitySlug: 'orthopaedics',
      preferredDate: '2026-11-30',
      preferredSession: 'morning',
      consultationType: 'in_person',
    });
    expect(url).toBe(
      `/appointments?consultant=${activeDoc.id}&speciality=orthopaedics&date=2026-11-30&session=morning&type=in_person`,
    );
  });
});

describe('Consultant profile rendering, SEO, sitemap & homepage/speciality integration', () => {
  it('renders individual consultant profile sections safely without leaking admin metadata or false confirmations', () => {
    const fullRecord = createIsolatedVerifiedTestConsultant();
    const peerRecord = createIsolatedVerifiedTestConsultant({
      id: '55555555-5555-4555-8555-555555555555',
      slug: 'test-peer-ortho',
      fullName: 'Meera Nair (Test Fixture)',
      displayOrder: 2,
    });

    const dto = toConsultantPublicDTO(fullRecord);
    const peerDto = toConsultantPublicDTO(peerRecord);
    expect(dto).not.toBeNull();
    expect(peerDto).not.toBeNull();
    if (!dto || !peerDto) {
      return;
    }

    const html = renderPage(
      <ConsultantDetailView
        consultant={dto}
        scheduleRules={[]}
        scheduleExceptions={[]}
        relatedConsultants={[peerDto]}
      />,
    );

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain(dto.displayName);
    expect(html).toContain('MBBS');
    expect(html).toContain('MS (Orthopaedics)');
    expect(html).toContain('TEST-APMC-00001');
    expect(html).toContain('₹500');
    expect(html).toContain('Other verified consultants in Orthopaedics');
    expect(html).toContain(peerDto.displayName);
    expect(html).not.toContain('Available Today');
    expect(html).not.toContain('Appointment Confirmed');
    expect(html).not.toContain('privatePhoneNumber');
    expect(html).not.toContain('+919999988888');
    expect(html).not.toContain('INTERNAL_ADMIN_NOTE_XYZ');
    expect(html).not.toContain('reg-scan.pdf');

    // Unknown consultation fee renders honest reception message
    const unknownFeeDto: ConsultantPublicDTO = { ...dto, approvedFees: [] };
    const noFeeHtml = renderPage(
      <ConsultantDetailView
        consultant={unknownFeeDto}
        scheduleRules={[]}
        scheduleExceptions={[]}
        relatedConsultants={[]}
      />,
    );
    expect(noFeeHtml).toContain(
      'Please contact reception for consultation fee information.',
    );

    const panelHtml = renderPage(
      <ConsultantAvailabilityPanel
        consultant={dto}
        scheduleRules={[]}
        scheduleExceptions={[]}
      />,
    );
    expect(panelHtml).toContain('Schedule information pending confirmation');
    expect(panelHtml).toContain('Request an Appointment');

    expect(
      getRelatedConsultants(dto, 3, [fullRecord, peerRecord]).map((d) => d.slug),
    ).toEqual([peerDto.slug]);
  });

  it('integrates central consultant service into homepage & specialities without duplicating records', async () => {
    expect(getPublishedConsultantsBySpeciality('orthopaedics')).toEqual([]);

    const homeHtml = renderPage(await HomePage());
    expect(homeHtml).toContain('href="/doctors"');
    expect(homeHtml).not.toContain('Dr. ');

    const specElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'orthopaedics' }),
    });
    const specHtml = renderPage(specElement);
    expect(specHtml).toContain('Consultant availability is confirmed directly with reception');
    expect(specHtml).not.toContain('Dr. ');
  });

  it('generates ethical metadata, privacy-safe Physician JSON-LD & clean sitemap entries', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    const dirMeta = buildRouteMetadata({ routeKey: 'doctors' });
    expect(dirMeta.title).toBe('Find a Doctor | Elite Hospital Tirupati');

    const validDto = toConsultantPublicDTO(createIsolatedVerifiedTestConsultant());
    expect(validDto).not.toBeNull();
    if (!validDto) {
      return;
    }

    const docMeta = buildConsultantMetadata(validDto);
    const titleLower = String(docMeta.title).toLowerCase();
    expect(docMeta.robots).toEqual({ index: true, follow: true });
    expect(docMeta.alternates?.canonical).toBe(`/doctors/${validDto.slug}`);
    expect(titleLower).not.toContain('best ');
    expect(titleLower).not.toContain('no. 1');

    const physicianJsonLd = buildPhysicianStructuredData(validDto);
    expect(physicianJsonLd?.['@type']).toBe('Physician');
    expect(physicianJsonLd?.aggregateRating).toBeUndefined();
    expect(JSON.stringify(physicianJsonLd)).not.toContain('+919999988888');

    const fixtureDto = toConsultantPublicDTO(
      createIsolatedVerifiedTestConsultant({ isTestFixture: true }),
      { allowDevPreviewFixture: true },
    );
    expect(buildConsultantMetadata(fixtureDto).robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    });
    expect(buildPhysicianStructuredData(fixtureDto)).toBeNull();

    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    const entries = await sitemap();
    const urls = entries.map((item) => item.url);
    expect(urls).toContain('https://elitehospital.example/doctors');
    expect(urls.filter((url) => url.startsWith('https://elitehospital.example/doctors/'))).toEqual([]);
  });
});
