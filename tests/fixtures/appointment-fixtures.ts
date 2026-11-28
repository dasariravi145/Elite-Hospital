import { computeIdempotencyRequestFingerprint } from '@/domain/appointments/security';
import type {
  AppointmentAccessTokenEntity,
  AppointmentAllocationEntity,
  AppointmentEntity,
  AppointmentIdempotencyEntity,
  AppointmentOperationalNoteEntity,
  AppointmentQueueEntryEntity,
  AppointmentStatusHistoryEntity,
  AuditEventEntity,
  CommunicationPreferencesEntity,
  ConsultantEntity,
  ConsultantScheduleEntity,
  EnquiryEntity,
  EnquiryResponseEntity,
  EnquiryStatusHistoryEntity,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  LegalDocumentVersionEntity,
  NotificationOutboxEntity,
  PatientAccessOperation,
  PatientAccessSessionEntity,
  PatientChangeRequestEntity,
  PatientContactEntity,
  PrivacyAcknowledgementEntity,
  RescheduleProposalEntity,
  ScheduleExceptionEntity,
  SpecialityEntity,
  VerificationChallengeEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import type {
  PaginationParams,
  RepositoryRegistry,
  UnitOfWorkManager,
} from '@/repositories/interfaces';
import { redactAuditMetadata } from '@/server/security/audit-log';
import {
  NotificationProviderRegistry,
  type VerificationOtpDispatchRequest,
} from '@/services/notifications/provider-abstraction';
import type { SpecialitySlug } from '@/types/hospital';
import {
  type InMemoryAdminDbState,
  buildInMemoryAdminRepositories,
  createDefaultInMemoryAdminState,
} from './admin-fixtures';
import {
  type InMemoryConsultantGovernanceState,
  buildInMemoryConsultantGovernanceRepository,
  createDefaultInMemoryConsultantGovernanceState,
} from './consultant-governance-fixtures';
import {
  type InMemoryKnowledgeDbState,
  buildInMemoryKnowledgeRepository,
  createDefaultInMemoryKnowledgeState,
} from './knowledge-fixtures';
import {
  type InMemoryAssistantDbState,
  buildInMemoryAssistantRepository,
  createDefaultInMemoryAssistantState,
} from './assistant-fixtures';
import {
  type InMemoryCmsDbState,
  buildInMemoryCmsContentRepository,
  createDefaultInMemoryCmsDbState,
} from './cms-content-fixtures';
import {
  type InMemoryCommunicationDbState,
  buildInMemoryCommunicationRepository,
  createDefaultInMemoryCommunicationState,
} from './communication-fixtures';
import {
  type InMemoryGovernanceDbState,
  buildInMemoryGovernanceRepository,
  createDefaultInMemoryGovernanceState,
} from './governance-fixtures';

export const TEST_PRIVACY_VERSION_ID = '11111111-1111-4111-8111-111111111111';
export const TEST_DRAFT_PRIVACY_VERSION_ID = '22222222-2222-4222-8222-222222222222';
export const TEST_ORTHO_SPEC_ID = '33333333-3333-4333-8333-333333333333';
export const TEST_DERM_SPEC_ID = '44444444-4444-4444-8444-444444444444';
export const TEST_INACTIVE_SPEC_ID = '55555555-5555-4555-8555-555555555555';
export const TEST_VERIFIED_CONSULTANT_ID = '66666666-6666-4666-8666-666666666666';
export const TEST_UNPUBLISHED_CONSULTANT_ID = '77777777-7777-4777-8777-777777777777';
export const TEST_STAFF_ID = '88888888-8888-4888-8888-888888888888';

export const TEST_HOSPITAL_SETTINGS: HospitalSettingsRecord = {
  id: '00000000-0000-4000-8000-000000000001',
  hospitalKey: 'elite-hospital-tirupati',
  hospitalName: 'Elite Hospital',
  teluguName: 'ఎలైట్ హాస్పిటల్',
  tagline: {
    en: 'Caring Hands. Curing Hearts.',
    te: 'సంరక్షించే చేతులు. స్వస్థత చేకూర్చే హృదయాలు.',
  },
  approvedAddress: {
    en: "Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati, Andhra Pradesh – 517501, India.",
    te: 'ప్లాట్ నం. 10-14-576/6, రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి.',
  },
  generalTelephoneDisplay: '077998 10077',
  generalTelephoneE164: '+917799810077',
  schedulingTimezone: 'Asia/Kolkata',
  generalOpeningInfo: { en: 'Monday to Saturday', te: 'సోమవారం నుండి శనివారం' },
  generalOpdInfo: {
    en: '9:30 AM – 1:30 PM | 4:00 PM – 7:30 PM',
    te: '9:30 AM – 1:30 PM | 4:00 PM – 7:30 PM',
  },
  appointmentRequestsEnabled: true,
  onlineConsultationEnabled: false,
  emergencyDepartment24hVerified: false,
  bookingWindowDays: 30,
  bookingConfiguration: {
    allowUnknownScheduleRequests: true,
    requireApprovedPrivacyVersion: true,
    duplicateCooldownMinutes: 60,
  },
  verificationStatus: 'provisional',
  updatedAt: new Date('2026-11-25T00:00:00.000Z'),
  version: 1,
};

export const TEST_SPECIALITIES: ReadonlyArray<SpecialityEntity> = [
  {
    id: TEST_ORTHO_SPEC_ID,
    slug: 'orthopaedics',
    name: { en: 'Orthopaedics', te: 'ఎముకలు మరియు కీళ్ల వైద్యం' },
    summary: { en: 'Bone and joint consultations.', te: 'కీళ్ల సంప్రదింపులు.' },
    displayOrder: 1,
    verificationStatus: 'verified',
    publicationStatus: 'published',
    appointmentRequestEligible: true,
    isActive: true,
  },
  {
    id: TEST_DERM_SPEC_ID,
    slug: 'dermatology',
    name: { en: 'Dermatology', te: 'చర్మ వైద్యం' },
    summary: { en: 'Skin consultations.', te: 'చర్మ సంప్రదింపులు.' },
    displayOrder: 4,
    verificationStatus: 'verified',
    publicationStatus: 'published',
    appointmentRequestEligible: true,
    isActive: true,
  },
  {
    id: TEST_INACTIVE_SPEC_ID,
    slug: 'psychiatry',
    name: { en: 'Psychiatry', te: 'మానసిక వైద్యం' },
    summary: { en: 'Inactive test speciality.', te: 'నిష్క్రియ విభాగం.' },
    displayOrder: 7,
    verificationStatus: 'provisional',
    publicationStatus: 'unpublished',
    appointmentRequestEligible: false,
    isActive: false,
  },
];

export const TEST_VERIFIED_CONSULTANT: ConsultantEntity = {
  id: TEST_VERIFIED_CONSULTANT_ID,
  slug: 'dr-test-orthopaedics',
  fullName: 'Synthetic Orthopaedic Consultant',
  approvedTitle: 'Dr.',
  designation: { en: 'Consultant Orthopaedic Surgeon', te: 'ఆర్థోపెడిక్ సర్జన్' },
  primarySpecialityId: TEST_ORTHO_SPEC_ID,
  additionalSpecialityIds: [],
  qualifications: 'MS (Orthopaedics)',
  consultationTypes: ['in_person', 'follow_up'],
  consultationFeeMinorUnits: 50000,
  feeCurrency: 'INR',
  feeApproved: true,
  verificationStatus: 'verified',
  publicationStatus: 'published',
  isActive: true,
  appointmentRequestEligible: true,
  onlineConsultationEligible: false,
  portraitAssetKey: null,
  version: 1,
};

export const TEST_UNPUBLISHED_CONSULTANT: ConsultantEntity = {
  ...TEST_VERIFIED_CONSULTANT,
  id: TEST_UNPUBLISHED_CONSULTANT_ID,
  slug: 'dr-unpublished-test',
  publicationStatus: 'unpublished',
  verificationStatus: 'pending_review',
  isActive: false,
  appointmentRequestEligible: false,
};

export const TEST_APPROVED_SCHEDULE: ConsultantScheduleEntity = {
  id: '99999999-9999-4999-8999-999999999991',
  consultantId: TEST_VERIFIED_CONSULTANT_ID,
  dayOfWeek: 1, // Monday
  sessionId: 'morning',
  consultationType: 'in_person',
  startTime24: '09:30',
  endTime24: '13:30',
  effectiveStartDate: '2026-11-01',
  effectiveEndDate: '2027-12-31',
  slotDurationMinutes: 15,
  approvedCapacity: 2,
  appointmentRequestEligible: true,
  approvalStatus: 'approved',
  isActive: true,
  version: 1,
};

export const TEST_APPROVED_PRIVACY_VERSION: LegalDocumentVersionEntity = {
  id: TEST_PRIVACY_VERSION_ID,
  documentType: 'privacy-policy',
  versionTag: 'v1.0-approved',
  approvalStatus: 'approved',
  contentChecksum: 'abc123',
  effectiveAt: new Date('2026-11-25T00:00:00.000Z'),
  approvedAt: new Date('2026-11-25T00:00:00.000Z'),
  createdAt: new Date('2026-11-25T00:00:00.000Z'),
};

export const TEST_DRAFT_PRIVACY_VERSION: LegalDocumentVersionEntity = {
  id: TEST_DRAFT_PRIVACY_VERSION_ID,
  documentType: 'privacy-policy',
  versionTag: 'draft-1.0',
  approvalStatus: 'draft',
  contentChecksum: 'draft000',
  effectiveAt: null,
  approvedAt: null,
  createdAt: new Date('2026-11-25T00:00:00.000Z'),
};

export interface InMemoryDatabaseState {
  settings: HospitalSettingsRecord;
  specialities: SpecialityEntity[];
  consultants: ConsultantEntity[];
  schedules: ConsultantScheduleEntity[];
  exceptions: ScheduleExceptionEntity[];
  closures: HospitalClosureEntity[];
  legalVersions: LegalDocumentVersionEntity[];
  patients: PatientContactEntity[];
  privacyAcknowledgements: PrivacyAcknowledgementEntity[];
  communicationPreferences: CommunicationPreferencesEntity[];
  appointments: AppointmentEntity[];
  statusHistory: AppointmentStatusHistoryEntity[];
  allocations: AppointmentAllocationEntity[];
  accessTokens: AppointmentAccessTokenEntity[];
  idempotencyKeys: AppointmentIdempotencyEntity[];
  enquiries: EnquiryEntity[];
  enquiryHistory: EnquiryStatusHistoryEntity[];
  outbox: NotificationOutboxEntity[];
  auditEvents: AuditEventEntity[];
  verificationChallenges: VerificationChallengeEntity[];
  patientAccessSessions: PatientAccessSessionEntity[];
  changeRequests: PatientChangeRequestEntity[];
  rescheduleProposals: RescheduleProposalEntity[];
  operationalNotes?: AppointmentOperationalNoteEntity[];
  queueEntries?: AppointmentQueueEntryEntity[];
  enquiryResponses?: EnquiryResponseEntity[];
  admin: InMemoryAdminDbState;
  consultantGovernance?: InMemoryConsultantGovernanceState;
  cmsContent?: InMemoryCmsDbState;
  knowledge?: InMemoryKnowledgeDbState;
  communications?: InMemoryCommunicationDbState;
  governance?: InMemoryGovernanceDbState;
}

function makeUuid(counter: number): string {
  const hex = counter.toString(16).padStart(12, '0');
  return `aaaaaaaa-aaaa-4aaa-8aaa-${hex}`;
}

function cloneState(state: InMemoryDatabaseState): InMemoryDatabaseState {
  return structuredClone(state);
}

export function createDefaultTestDbState(
  overrides?: Partial<InMemoryDatabaseState>,
): InMemoryDatabaseState {
  return {
    settings: structuredClone(TEST_HOSPITAL_SETTINGS),
    specialities: [...TEST_SPECIALITIES],
    consultants: [TEST_VERIFIED_CONSULTANT, TEST_UNPUBLISHED_CONSULTANT],
    schedules: [TEST_APPROVED_SCHEDULE],
    exceptions: [],
    closures: [],
    legalVersions: [TEST_APPROVED_PRIVACY_VERSION, TEST_DRAFT_PRIVACY_VERSION],
    patients: [],
    privacyAcknowledgements: [],
    communicationPreferences: [],
    appointments: [],
    statusHistory: [],
    allocations: [],
    accessTokens: [],
    idempotencyKeys: [],
    enquiries: [],
    enquiryHistory: [],
    outbox: [],
    auditEvents: [],
    verificationChallenges: [],
    patientAccessSessions: [],
    changeRequests: [],
    rescheduleProposals: [],
    operationalNotes: [],
    queueEntries: [],
    enquiryResponses: [],
    admin: createDefaultInMemoryAdminState(),
    consultantGovernance: createDefaultInMemoryConsultantGovernanceState(),
    cmsContent: createDefaultInMemoryCmsDbState(),
    knowledge: createDefaultInMemoryKnowledgeState(),
    communications: createDefaultInMemoryCommunicationState(),
    governance: createDefaultInMemoryGovernanceState(),
    ...overrides,
  };
}

/**
 * Isolated in-memory transactional UnitOfWork fixture simulating PostgreSQL
 * snapshot commit/rollback, unique constraints, and optimistic version checks.
 */
export function createInMemoryAppointmentUnitOfWork(
  initialState: InMemoryDatabaseState = createDefaultTestDbState(),
): UnitOfWorkManager & {
  readonly uow: UnitOfWorkManager;
  readonly state: InMemoryDatabaseState;
  readonly assistantState: InMemoryAssistantDbState;
  readonly communicationState: InMemoryCommunicationDbState;
  readonly governanceState: InMemoryGovernanceDbState;
} {
  const committedState = cloneState(initialState);
  let seq = 1;

  const buildRepos = (s: InMemoryDatabaseState): RepositoryRegistry => ({
    hospitalSettings: {
      async getByHospitalKey(key: string) {
        return s.settings.hospitalKey === key ? s.settings : null;
      },
    },
    specialities: {
      async findById(id: string) {
        return s.specialities.find((item) => item.id === id) ?? null;
      },
      async findBySlug(slug: SpecialitySlug) {
        return s.specialities.find((item) => item.slug === slug) ?? null;
      },
      async listPublicActive() {
        return s.specialities.filter(
          (item) => item.isActive && item.publicationStatus === 'published',
        );
      },
    },
    consultants: {
      async findById(id: string) {
        return s.consultants.find((item) => item.id === id) ?? null;
      },
      async findBySlug(slug: string) {
        return s.consultants.find((item) => item.slug === slug) ?? null;
      },
      async listPublished(pagination: PaginationParams) {
        return s.consultants
          .filter(
            (c) =>
              c.isActive &&
              c.publicationStatus === 'published' &&
              c.verificationStatus === 'verified',
          )
          .slice(pagination.offset, pagination.offset + pagination.limit);
      },
      async listPublishedBySpeciality(specId: string, pagination: PaginationParams) {
        return s.consultants
          .filter(
            (c) =>
              c.primarySpecialityId === specId &&
              c.isActive &&
              c.publicationStatus === 'published' &&
              c.verificationStatus === 'verified',
          )
          .slice(pagination.offset, pagination.offset + pagination.limit);
      },
      async lockConsultantForAllocation() {
        // Serialized logically inside isolated synchronous unit tests.
      },
    },
    consultantSchedules: {
      async findApprovedByConsultant(consultantId: string) {
        return s.schedules.filter(
          (rule) =>
            rule.consultantId === consultantId &&
            rule.isActive &&
            rule.approvalStatus === 'approved',
        );
      },
    },
    scheduleExceptions: {
      async findApprovedForConsultantAndDate(consultantId: string, isoDate: string) {
        return s.exceptions.filter(
          (exc) =>
            exc.isActive &&
            exc.approvalStatus === 'approved' &&
            exc.exceptionDate === isoDate &&
            (exc.consultantId === consultantId || exc.consultantId === null),
        );
      },
    },
    hospitalClosures: {
      async findApprovedForDate(isoDate: string) {
        return s.closures.filter(
          (c) =>
            c.isActive && c.approvalStatus === 'approved' && c.closureDate === isoDate,
        );
      },
    },
    legalVersions: {
      async findByTypeAndVersion(docType, tag) {
        return (
          s.legalVersions.find(
            (v) => v.documentType === docType && v.versionTag === tag,
          ) ?? null
        );
      },
    },
    patients: {
      async findById(id: string) {
        return s.patients.find((p) => p.id === id) ?? null;
      },
      async findByPhoneE164(phoneE164: string) {
        return s.patients.filter((p) => p.phoneE164 === phoneE164);
      },
      async create(input) {
        const now = new Date('2026-11-25T10:00:00.000Z');
        const created: PatientContactEntity = {
          id: makeUuid(seq++),
          fullName: input.fullName,
          phoneE164: input.phoneE164,
          phoneLast4: input.phoneLast4,
          email: input.email,
          preferredLanguage: input.preferredLanguage,
          isRepresentedPatient: input.isRepresentedPatient,
          representativeName: input.representativeName,
          representativeRelationship: input.representativeRelationship,
          retentionExpiresAt: null,
          anonymizedAt: null,
          createdAt: now,
          updatedAt: now,
          version: 1,
        };
        s.patients.push(created);
        return created;
      },
      async anonymize(patientId, anonymizedAt, expectedVersion) {
        const idx = s.patients.findIndex(
          (p) => p.id === patientId && p.version === expectedVersion,
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Patient optimistic lock conflict.',
          });
        }
        const curr = s.patients[idx]!;
        s.patients[idx] = {
          ...curr,
          fullName: 'ANONYMIZED',
          phoneE164: '+910000000000',
          phoneLast4: '0000',
          email: null,
          anonymizedAt,
          updatedAt: anonymizedAt,
          version: curr.version + 1,
        };
      },
    },
    privacyAcknowledgements: {
      async record(input) {
        const row: PrivacyAcknowledgementEntity = {
          id: makeUuid(seq++),
          patientId: input.patientId,
          enquiryReferenceId: input.enquiryReferenceId,
          legalDocumentVersionId: input.legalDocumentVersionId,
          processingPurpose: input.processingPurpose,
          acknowledgementType: input.acknowledgementType,
          consentState: input.consentState,
          language: input.language,
          recordedAt: new Date('2026-11-25T10:00:00.000Z'),
          withdrawnAt: null,
        };
        s.privacyAcknowledgements.push(row);
        return row;
      },
    },
    communicationPreferences: {
      async findByPatientId(patientId) {
        return (
          s.communicationPreferences.find((c) => c.patientId === patientId) ?? null
        );
      },
      async upsertForPatient(input) {
        const existingIdx = s.communicationPreferences.findIndex(
          (c) => c.patientId === input.patientId,
        );
        const nextRow: CommunicationPreferencesEntity = {
          id: existingIdx >= 0 ? s.communicationPreferences[existingIdx]!.id : makeUuid(seq++),
          patientId: input.patientId,
          allowPhoneCalls: input.allowPhoneCalls,
          allowSms: input.allowSms,
          allowEmail: input.allowEmail,
          allowWhatsappTransactional: input.allowWhatsappTransactional,
          allowMarketingCommunications: input.allowMarketingCommunications,
          preferredLanguage: input.preferredLanguage,
          consentVersion: input.consentVersion,
          updatedAt: new Date('2026-11-25T10:00:00.000Z'),
          version:
            existingIdx >= 0
              ? s.communicationPreferences[existingIdx]!.version + 1
              : 1,
        };
        if (existingIdx >= 0) {
          s.communicationPreferences[existingIdx] = nextRow;
        } else {
          s.communicationPreferences.push(nextRow);
        }
        return nextRow;
      },
    },
    appointments: {
      async findById(id) {
        return s.appointments.find((a) => a.id === id) ?? null;
      },
      async findByReferenceCode(ref) {
        return s.appointments.find((a) => a.referenceCode === ref) ?? null;
      },
      async listByPatientId(patientId, pagination) {
        return s.appointments
          .filter((a) => a.patientId === patientId)
          .slice(pagination.offset, pagination.offset + pagination.limit);
      },
      async listForAdmin(params) {
        return s.appointments
          .filter((a) => (!params.status || a.status === params.status))
          .slice(params.pagination.offset, params.pagination.offset + params.pagination.limit);
      },
      async create(input) {
        if (s.appointments.some((a) => a.referenceCode === input.referenceCode)) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Duplicate appointment referenceCode.',
          });
        }
        const now = input.createdAt ?? new Date();
        const created: AppointmentEntity = {
          id: makeUuid(seq++),
          referenceCode: input.referenceCode,
          patientId: input.patientId,
          specialityId: input.specialityId,
          requestedConsultantId: input.requestedConsultantId,
          assignedConsultantId: input.assignedConsultantId,
          consultationType: input.consultationType,
          requestSource: input.requestSource,
          preferredDate: input.preferredDate,
          preferredSession: input.preferredSession,
          confirmedStartAt: null,
          confirmedEndAt: null,
          status: input.status,
          privacyAcknowledgementId: input.privacyAcknowledgementId,
          patientFacingMessage: input.patientFacingMessage,
          preferredLanguage: input.preferredLanguage,
          receptionVerifiedBy: null,
          confirmedAt: null,
          cancelledAt: null,
          completedAt: null,
          retentionExpiresAt: null,
          createdAt: now,
          updatedAt: now,
          version: 1,
        };
        s.appointments.push(created);
        return created;
      },
      async updateWithOptimisticLock(input) {
        const idx = s.appointments.findIndex(
          (a) => a.id === input.appointmentId && a.version === input.expectedVersion,
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Stale appointment version conflict.',
          });
        }
        const curr = s.appointments[idx]!;
        const updated: AppointmentEntity = {
          ...curr,
          status: input.patch.status,
          assignedConsultantId:
            input.patch.assignedConsultantId !== undefined
              ? input.patch.assignedConsultantId
              : curr.assignedConsultantId,
          confirmedStartAt:
            input.patch.confirmedStartAt !== undefined
              ? input.patch.confirmedStartAt
              : curr.confirmedStartAt,
          confirmedEndAt:
            input.patch.confirmedEndAt !== undefined
              ? input.patch.confirmedEndAt
              : curr.confirmedEndAt,
          receptionVerifiedBy:
            input.patch.receptionVerifiedBy !== undefined
              ? input.patch.receptionVerifiedBy
              : curr.receptionVerifiedBy,
          patientFacingMessage:
            input.patch.patientFacingMessage !== undefined
              ? input.patch.patientFacingMessage
              : curr.patientFacingMessage,
          confirmedAt:
            input.patch.confirmedAt !== undefined
              ? input.patch.confirmedAt
              : curr.confirmedAt,
          cancelledAt:
            input.patch.cancelledAt !== undefined
              ? input.patch.cancelledAt
              : curr.cancelledAt,
          completedAt:
            input.patch.completedAt !== undefined
              ? input.patch.completedAt
              : curr.completedAt,
          updatedAt: new Date('2026-11-25T10:05:00.000Z'),
          version: curr.version + 1,
        };
        s.appointments[idx] = updated;
        return updated;
      },
    },
    statusHistory: {
      async append(input) {
        const row: AppointmentStatusHistoryEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          previousStatus: input.previousStatus,
          newStatus: input.newStatus,
          actorType: input.actorType,
          actorId: input.actorId,
          reasonCode: input.reasonCode,
          patientFacingMessage: input.patientFacingMessage,
          correlationId: input.correlationId,
          createdAt: new Date('2026-11-25T10:00:00.000Z'),
        };
        s.statusHistory.push(row);
        return row;
      },
      async listByAppointmentId(appointmentId) {
        return s.statusHistory.filter((h) => h.appointmentId === appointmentId);
      },
    },
    allocations: {
      async findActiveByAppointmentId(appointmentId) {
        return (
          s.allocations.find(
            (a) => a.appointmentId === appointmentId && a.allocationStatus === 'ACTIVE',
          ) ?? null
        );
      },
      async countActiveForConsultantSession(consultantId, slotDate, sessionId) {
        return s.allocations.filter(
          (a) =>
            a.consultantId === consultantId &&
            a.slotDate === slotDate &&
            a.sessionId === sessionId &&
            a.allocationStatus === 'ACTIVE',
        ).length;
      },
      async hasOverlappingActiveExactAllocation(consultantId, startAt, endAt) {
        return s.allocations.some(
          (a) =>
            a.consultantId === consultantId &&
            a.allocationStatus === 'ACTIVE' &&
            a.allocationMode === 'exact_slot' &&
            a.confirmedStartAt < endAt &&
            a.confirmedEndAt > startAt,
        );
      },
      async createActiveAllocation(input) {
        if (
          s.allocations.some(
            (a) =>
              a.appointmentId === input.appointmentId &&
              a.allocationStatus === 'ACTIVE',
          )
        ) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            internalMessage: 'Duplicate active appointment allocation constraint.',
          });
        }
        if (
          input.allocationMode === 'exact_slot' &&
          s.allocations.some(
            (a) =>
              a.consultantId === input.consultantId &&
              a.allocationStatus === 'ACTIVE' &&
              a.allocationMode === 'exact_slot' &&
              a.confirmedStartAt < input.confirmedEndAt &&
              a.confirmedEndAt > input.confirmedStartAt,
          )
        ) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            internalMessage: 'Database overlap exclusion violation.',
          });
        }
        const row: AppointmentAllocationEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          consultantId: input.consultantId,
          allocationMode: input.allocationMode,
          slotDate: input.slotDate,
          sessionId: input.sessionId,
          confirmedStartAt: input.confirmedStartAt,
          confirmedEndAt: input.confirmedEndAt,
          allocationStatus: 'ACTIVE',
          capacityResourceRef: input.capacityResourceRef,
          approvedCapacitySnapshot: input.approvedCapacitySnapshot,
          createdAt: new Date('2026-11-25T10:05:00.000Z'),
          releasedAt: null,
          version: 1,
        };
        s.allocations.push(row);
        return row;
      },
      async releaseActiveAllocation(appointmentId, releasedAt, expectedVersion) {
        const idx = s.allocations.findIndex(
          (a) =>
            a.appointmentId === appointmentId &&
            a.allocationStatus === 'ACTIVE' &&
            a.version === expectedVersion,
        );
        if (idx === -1) {
          return null;
        }
        const updated: AppointmentAllocationEntity = {
          ...s.allocations[idx]!,
          allocationStatus: 'RELEASED',
          releasedAt,
          version: expectedVersion + 1,
        };
        s.allocations[idx] = updated;
        return updated;
      },
    },
    accessTokens: {
      async create(input) {
        if (s.accessTokens.some((t) => t.tokenHash === input.tokenHash)) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Duplicate token hash.',
          });
        }
        const row: AppointmentAccessTokenEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          purpose: input.purpose,
          tokenHash: input.tokenHash,
          createdAt: new Date('2026-11-25T10:00:00.000Z'),
          expiresAt: input.expiresAt,
          revokedAt: null,
          consumedAt: null,
        };
        s.accessTokens.push(row);
        return row;
      },
      async findByTokenHash(tokenHash) {
        return s.accessTokens.find((t) => t.tokenHash === tokenHash) ?? null;
      },
      async markConsumed(tokenId, consumedAt) {
        const idx = s.accessTokens.findIndex((t) => t.id === tokenId);
        if (idx >= 0) {
          s.accessTokens[idx] = { ...s.accessTokens[idx]!, consumedAt };
        }
      },
      async revokeActiveForAppointment(appointmentId, revokedAt) {
        s.accessTokens = s.accessTokens.map((t) =>
          t.appointmentId === appointmentId && t.revokedAt === null
            ? { ...t, revokedAt }
            : t,
        );
      },
    },
    idempotency: {
      async findByScopeAndKey(scope, key) {
        return (
          s.idempotencyKeys.find(
            (item) => item.operationScope === scope && item.idempotencyKey === key,
          ) ?? null
        );
      },
      async tryAcquire(input) {
        const existing = s.idempotencyKeys.find(
          (item) =>
            item.operationScope === input.operationScope &&
            item.idempotencyKey === input.idempotencyKey,
        );
        if (existing) {
          return { acquired: false, existing };
        }
        const row: AppointmentIdempotencyEntity = {
          id: makeUuid(seq++),
          operationScope: input.operationScope,
          idempotencyKey: input.idempotencyKey,
          requestFingerprint: input.requestFingerprint,
          appointmentId: null,
          processingStatus: 'IN_PROGRESS',
          createdAt: new Date('2026-11-25T10:00:00.000Z'),
          expiresAt: input.expiresAt,
        };
        s.idempotencyKeys.push(row);
        return { acquired: true, existing: row };
      },
      async markCompleted(id, appointmentId) {
        const idx = s.idempotencyKeys.findIndex((item) => item.id === id);
        if (idx >= 0) {
          s.idempotencyKeys[idx] = {
            ...s.idempotencyKeys[idx]!,
            appointmentId,
            processingStatus: 'COMPLETED',
          };
        }
      },
      async markFailed(id) {
        const idx = s.idempotencyKeys.findIndex((item) => item.id === id);
        if (idx >= 0) {
          s.idempotencyKeys[idx] = {
            ...s.idempotencyKeys[idx]!,
            processingStatus: 'FAILED',
          };
        }
      },
    },
    enquiries: {
      async findById(id) {
        return s.enquiries.find((e) => e.id === id) ?? null;
      },
      async findByReferenceCode(ref) {
        return s.enquiries.find((e) => e.referenceCode === ref) ?? null;
      },
      async create(input) {
        const now = new Date('2026-11-25T10:00:00.000Z');
        const created: EnquiryEntity = {
          id: makeUuid(seq++),
          referenceCode: input.referenceCode,
          contactName: input.contactName,
          phoneE164: input.phoneE164,
          email: input.email,
          category: input.category,
          messageBody: input.messageBody,
          preferredLanguage: input.preferredLanguage,
          privacyAcknowledgementId: input.privacyAcknowledgementId,
          status: input.status,
          assignedStaffId: null,
          retentionExpiresAt: null,
          createdAt: now,
          updatedAt: now,
          version: 1,
        };
        s.enquiries.push(created);
        return created;
      },
      async updateStatusWithOptimisticLock(input) {
        const idx = s.enquiries.findIndex(
          (e) => e.id === input.enquiryId && e.version === input.expectedVersion,
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Enquiry optimistic lock conflict.',
          });
        }
        const curr = s.enquiries[idx]!;
        const updated: EnquiryEntity = {
          ...curr,
          status: input.nextStatus,
          assignedStaffId:
            input.assignedStaffId !== undefined
              ? input.assignedStaffId
              : curr.assignedStaffId,
          updatedAt: new Date('2026-11-25T10:05:00.000Z'),
          version: curr.version + 1,
        };
        s.enquiries[idx] = updated;
        return updated;
      },
      async appendHistory(input) {
        const row: EnquiryStatusHistoryEntity = {
          id: makeUuid(seq++),
          enquiryId: input.enquiryId,
          previousStatus: input.previousStatus,
          newStatus: input.newStatus,
          actorType: input.actorType,
          actorId: input.actorId,
          reasonCode: input.reasonCode,
          correlationId: input.correlationId,
          createdAt: new Date('2026-11-25T10:00:00.000Z'),
        };
        s.enquiryHistory.push(row);
        return row;
      },
    },
    outbox: {
      async enqueue(input) {
        const existing = s.outbox.find(
          (item) => item.idempotencyKey === input.idempotencyKey,
        );
        if (existing) {
          return existing;
        }
        const created: NotificationOutboxEntity = {
          id: makeUuid(seq++),
          idempotencyKey: input.idempotencyKey,
          eventType: input.eventType,
          aggregateType: input.aggregateType,
          aggregateId: input.aggregateId,
          eventVersion: 1,
          channel: input.channel,
          payload: input.payload,
          correlationId: input.correlationId,
          deliveryStatus: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          nextRetryAt: null,
          sanitizedErrorCode: null,
          createdAt: new Date('2026-11-25T10:00:00.000Z'),
          processedAt: null,
        };
        s.outbox.push(created);
        return created;
      },
      async listPendingBatch(_now, limit) {
        return s.outbox
          .filter((item) => item.deliveryStatus === 'PENDING')
          .slice(0, limit);
      },
    },
    auditEvents: {
      async append(input) {
        const row: AuditEventEntity = {
          id: makeUuid(seq++),
          actorType: input.actorType,
          actorId: input.actorId,
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: redactAuditMetadata({
            ...input.sanitizedChangeMetadata,
          }),
          outcome: input.outcome,
          ipHash: input.ipHash ?? null,
          createdAt: new Date('2026-11-25T10:00:00.000Z'),
        };
        s.auditEvents.push(row);
        return row;
      },
      async listByResource(resourceType, resourceId, pagination) {
        return s.auditEvents
          .filter(
            (item) =>
              item.resourceType === resourceType && item.resourceId === resourceId,
          )
          .slice(pagination.offset, pagination.offset + pagination.limit);
      },
      async querySanitizedEvents(queryParams) {
        let filtered = [...s.auditEvents].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
        );
        if (queryParams.actorId) {
          filtered = filtered.filter((e) => e.actorId === queryParams.actorId);
        }
        if (queryParams.action?.trim()) {
          const term = queryParams.action.trim().toLowerCase();
          filtered = filtered.filter((e) => e.action.toLowerCase().includes(term));
        }
        if (queryParams.resourceType?.trim()) {
          filtered = filtered.filter(
            (e) => e.resourceType === queryParams.resourceType?.trim(),
          );
        }
        if (queryParams.outcome) {
          filtered = filtered.filter((e) => e.outcome === queryParams.outcome);
        }
        if (queryParams.correlationId?.trim()) {
          filtered = filtered.filter(
            (e) => e.correlationId === queryParams.correlationId?.trim(),
          );
        }
        if (queryParams.dateFrom) {
          filtered = filtered.filter((e) => e.createdAt >= queryParams.dateFrom!);
        }
        if (queryParams.dateTo) {
          filtered = filtered.filter((e) => e.createdAt <= queryParams.dateTo!);
        }
        const totalCount = filtered.length;
        const items = filtered.slice(
          queryParams.pagination.offset,
          queryParams.pagination.offset + queryParams.pagination.limit,
        );
        return { items, totalCount };
      },
    },
    verificationChallenges: {
      async create(input) {
        const now = new Date('2026-11-29T06:00:00.000Z');
        const created: VerificationChallengeEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          purpose: input.purpose,
          channel: input.channel,
          protectedDestination: input.protectedDestination,
          codeDigest: input.codeDigest,
          attemptCount: 0,
          maxAttempts: input.maxAttempts,
          challengeStatus: 'PENDING',
          deliveryState: input.deliveryState,
          correlationId: input.correlationId,
          createdAt: now,
          lastAttemptAt: null,
          expiresAt: input.expiresAt,
          consumedAt: null,
          revokedAt: null,
        };
        s.verificationChallenges.push(created);
        return created;
      },
      async findById(id) {
        return s.verificationChallenges.find((c) => c.id === id) ?? null;
      },
      async findLatestForAppointment(appointmentId, purpose) {
        const matches = s.verificationChallenges.filter(
          (c) => c.appointmentId === appointmentId && c.purpose === purpose,
        );
        return matches[matches.length - 1] ?? null;
      },
      async revokePendingForAppointment(appointmentId, purpose, revokedAt) {
        s.verificationChallenges = s.verificationChallenges.map((c) =>
          c.appointmentId === appointmentId &&
          c.purpose === purpose &&
          c.challengeStatus === 'PENDING'
            ? { ...c, challengeStatus: 'REVOKED', revokedAt }
            : c,
        );
      },
      async incrementAttemptOrLock(input) {
        const idx = s.verificationChallenges.findIndex(
          (c) =>
            c.id === input.challengeId &&
            c.challengeStatus === 'PENDING' &&
            c.attemptCount < c.maxAttempts,
        );
        if (idx === -1) return null;
        const curr = s.verificationChallenges[idx]!;
        const nextCount = curr.attemptCount + 1;
        const updated: VerificationChallengeEntity = {
          ...curr,
          attemptCount: nextCount,
          lastAttemptAt: input.now,
          challengeStatus: nextCount >= curr.maxAttempts ? 'LOCKED' : 'PENDING',
        };
        s.verificationChallenges[idx] = updated;
        return updated;
      },
      async markVerifiedAndConsume(input) {
        const idx = s.verificationChallenges.findIndex(
          (c) =>
            c.id === input.challengeId &&
            c.challengeStatus === 'PENDING' &&
            c.consumedAt === null &&
            c.revokedAt === null &&
            c.expiresAt > input.now,
        );
        if (idx === -1) return null;
        const curr = s.verificationChallenges[idx]!;
        const updated: VerificationChallengeEntity = {
          ...curr,
          challengeStatus: 'VERIFIED',
          consumedAt: input.now,
          lastAttemptAt: input.now,
        };
        s.verificationChallenges[idx] = updated;
        return updated;
      },
    },
    patientAccessSessions: {
      async create(input) {
        const row: PatientAccessSessionEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          challengeId: input.challengeId,
          tokenHash: input.tokenHash,
          permittedOperations: [...input.permittedOperations] as PatientAccessOperation[],
          createdAt: new Date('2026-11-29T06:00:00.000Z'),
          expiresAt: input.expiresAt,
          revokedAt: null,
          lastAccessedAt: null,
        };
        s.patientAccessSessions.push(row);
        return row;
      },
      async findValidByTokenHash(tokenHash, now) {
        return (
          s.patientAccessSessions.find(
            (sess) =>
              sess.tokenHash === tokenHash &&
              sess.revokedAt === null &&
              sess.expiresAt > now,
          ) ?? null
        );
      },
      async touchLastAccessed(sessionId, accessedAt) {
        const idx = s.patientAccessSessions.findIndex((sess) => sess.id === sessionId);
        if (idx >= 0) {
          s.patientAccessSessions[idx] = {
            ...s.patientAccessSessions[idx]!,
            lastAccessedAt: accessedAt,
          };
        }
      },
      async revokeByTokenHash(tokenHash, revokedAt) {
        let revokedAny = false;
        s.patientAccessSessions = s.patientAccessSessions.map((sess) => {
          if (sess.tokenHash === tokenHash && sess.revokedAt === null) {
            revokedAny = true;
            return { ...sess, revokedAt };
          }
          return sess;
        });
        return revokedAny;
      },
      async revokeActiveForAppointment(appointmentId, revokedAt) {
        s.patientAccessSessions = s.patientAccessSessions.map((sess) =>
          sess.appointmentId === appointmentId && sess.revokedAt === null
            ? { ...sess, revokedAt }
            : sess,
        );
      },
    },
    changeRequests: {
      async findByIdempotencyKey(appointmentId, idempotencyKey) {
        return (
          s.changeRequests.find(
            (r) =>
              r.appointmentId === appointmentId && r.idempotencyKey === idempotencyKey,
          ) ?? null
        );
      },
      async findPendingByAppointmentAndType(appointmentId, requestType) {
        return (
          s.changeRequests.find(
            (r) =>
              r.appointmentId === appointmentId &&
              r.requestType === requestType &&
              r.status === 'PENDING',
          ) ?? null
        );
      },
      async create(input) {
        const now = new Date('2026-11-29T06:00:00.000Z');
        const created: PatientChangeRequestEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          requestType: input.requestType,
          requestedAlternativeDate: input.requestedAlternativeDate,
          requestedAlternativeSession: input.requestedAlternativeSession,
          status: 'PENDING',
          idempotencyKey: input.idempotencyKey,
          reviewedByStaffId: null,
          createdAt: now,
          reviewedAt: null,
          resolvedAt: null,
          updatedAt: now,
          version: 1,
        };
        s.changeRequests.push(created);
        return created;
      },
      async listByAppointmentId(appointmentId) {
        return s.changeRequests.filter((r) => r.appointmentId === appointmentId);
      },
    },
    rescheduleProposals: {
      async findById(id) {
        return s.rescheduleProposals.find((p) => p.id === id) ?? null;
      },
      async findLatestPendingByAppointment(appointmentId) {
        const items = s.rescheduleProposals.filter(
          (p) =>
            p.appointmentId === appointmentId &&
            p.status === 'PENDING_PATIENT_RESPONSE',
        );
        return items[items.length - 1] ?? null;
      },
      async updateDecisionWithOptimisticLock(input) {
        const idx = s.rescheduleProposals.findIndex(
          (p) =>
            p.id === input.proposalId &&
            p.version === input.expectedVersion &&
            p.status === 'PENDING_PATIENT_RESPONSE',
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Proposal stale or already resolved.',
          });
        }
        const curr = s.rescheduleProposals[idx]!;
        const updated: RescheduleProposalEntity = {
          ...curr,
          status: input.nextStatus,
          patientRespondedAt: input.patientRespondedAt,
          version: curr.version + 1,
        };
        s.rescheduleProposals[idx] = updated;
        return updated;
      },
    },
    ...buildInMemoryAdminRepositories({
      adminState: s.admin,
      opsState: s,
      nextUuid: () => makeUuid(seq++),
    }),
    receptionOps: {
      async listAppointmentsDirectory(params) {
        const notes = s.operationalNotes ?? [];
        void notes;
        let rows = [...s.appointments];
        if (params.status) rows = rows.filter((a) => a.status === params.status);
        if (params.statuses && params.statuses.length > 0) {
          rows = rows.filter((a) => params.statuses!.includes(a.status));
        }
        if (params.requestSource) {
          rows = rows.filter((a) => a.requestSource === params.requestSource);
        }
        if (params.specialityId) {
          rows = rows.filter((a) => a.specialityId === params.specialityId);
        }
        if (params.assignedConsultantIdFilter) {
          rows = rows.filter(
            (a) => a.assignedConsultantId === params.assignedConsultantIdFilter,
          );
        } else if (params.consultantId) {
          rows = rows.filter(
            (a) =>
              a.assignedConsultantId === params.consultantId ||
              a.requestedConsultantId === params.consultantId,
          );
        }
        if (params.onlyUnassigned) {
          rows = rows.filter((a) => a.assignedConsultantId === null);
        }
        if (params.preferredDate) {
          rows = rows.filter((a) => a.preferredDate === params.preferredDate);
        }
        if (params.dateFromIst) {
          rows = rows.filter((a) => a.preferredDate >= params.dateFromIst!);
        }
        if (params.dateToIst) {
          rows = rows.filter((a) => a.preferredDate <= params.dateToIst!);
        }
        if (params.session) {
          rows = rows.filter((a) => a.preferredSession === params.session);
        }
        if (params.onlyPendingChangeRequests) {
          const pendingApptIds = new Set(
            s.changeRequests
              .filter((c) => c.status === 'PENDING')
              .map((c) => c.appointmentId),
          );
          rows = rows.filter((a) => pendingApptIds.has(a.id));
        }
        if (params.search?.trim()) {
          const term = params.search.trim().toLowerCase();
          rows = rows.filter((a) => {
            if (a.referenceCode.toLowerCase().includes(term)) return true;
            const p = s.patients.find((pat) => pat.id === a.patientId);
            return Boolean(
              p &&
                (p.fullName.toLowerCase().includes(term) ||
                  p.phoneLast4.toLowerCase().includes(term)),
            );
          });
        }
        rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = rows.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        );
        const queueList = s.queueEntries ?? [];
        return {
          totalCount: rows.length,
          items: sliced.map((a) => {
            const patient = s.patients.find((p) => p.id === a.patientId) ?? null;
            const speciality =
              s.specialities.find((sp) => sp.id === a.specialityId) ?? null;
            const consultantId =
              a.assignedConsultantId ?? a.requestedConsultantId;
            const consultant = consultantId
              ? s.consultants.find((c) => c.id === consultantId) ?? null
              : null;
            const qList = queueList.filter((q) => q.appointmentId === a.id);
            return {
              appointment: a,
              patient,
              speciality,
              consultant,
              pendingChangeRequestCount: s.changeRequests.filter(
                (c) => c.appointmentId === a.id && c.status === 'PENDING',
              ).length,
              pendingRescheduleProposalCount: s.rescheduleProposals.filter(
                (p) =>
                  p.appointmentId === a.id &&
                  p.status === 'PENDING_PATIENT_RESPONSE',
              ).length,
              queueEntry: qList[qList.length - 1] ?? null,
            };
          }),
        };
      },
      async findAppointmentDossier(appointmentId) {
        const appointment = s.appointments.find((a) => a.id === appointmentId);
        if (!appointment) return null;
        const patient = s.patients.find((p) => p.id === appointment.patientId);
        if (!patient) return null;
        const speciality =
          s.specialities.find((sp) => sp.id === appointment.specialityId) ?? null;
        const consultantId =
          appointment.assignedConsultantId ?? appointment.requestedConsultantId;
        const consultant = consultantId
          ? s.consultants.find((c) => c.id === consultantId) ?? null
          : null;
        const qList = (s.queueEntries ?? []).filter(
          (q) => q.appointmentId === appointment.id,
        );
        return {
          appointment,
          patient,
          speciality,
          consultant,
          allocations: s.allocations
            .filter((al) => al.appointmentId === appointment.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          statusHistory: s.statusHistory
            .filter((h) => h.appointmentId === appointment.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          changeRequests: s.changeRequests
            .filter((c) => c.appointmentId === appointment.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          rescheduleProposals: s.rescheduleProposals
            .filter((p) => p.appointmentId === appointment.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          operationalNotes: (s.operationalNotes ?? [])
            .filter((n) => n.appointmentId === appointment.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          queueEntry: qList[qList.length - 1] ?? null,
        };
      },
      async listCalendarWindowData(params) {
        const targetConsultantId =
          params.assignedConsultantIdFilter ?? params.consultantId;
        const matchedConsultants = s.consultants.filter((c) => {
          if (!c.isActive) return false;
          if (params.specialityId && c.primarySpecialityId !== params.specialityId) {
            return false;
          }
          if (targetConsultantId && c.id !== targetConsultantId) return false;
          return true;
        });
        const consultantIdSet = new Set(matchedConsultants.map((c) => c.id));
        const activeAllocations = s.allocations.filter(
          (al) =>
            al.allocationStatus === 'ACTIVE' &&
            consultantIdSet.has(al.consultantId) &&
            al.slotDate >= params.dateFromIso &&
            al.slotDate <= params.dateToIso,
        );
        const apptIdSet = new Set(activeAllocations.map((al) => al.appointmentId));
        const matchedAppts = s.appointments.filter((a) => apptIdSet.has(a.id));
        const patIdSet = new Set(matchedAppts.map((a) => a.patientId));
        return {
          consultants: matchedConsultants,
          specialities: s.specialities.filter((sp) => sp.isActive),
          schedules: s.schedules.filter(
            (sc) =>
              sc.isActive &&
              sc.approvalStatus === 'approved' &&
              consultantIdSet.has(sc.consultantId),
          ),
          exceptions: s.exceptions.filter(
            (ex) =>
              ex.isActive &&
              ex.approvalStatus === 'approved' &&
              ex.exceptionDate >= params.dateFromIso &&
              ex.exceptionDate <= params.dateToIso &&
              (ex.consultantId === null || consultantIdSet.has(ex.consultantId)),
          ),
          closures: s.closures.filter(
            (cl) =>
              cl.isActive &&
              cl.approvalStatus === 'approved' &&
              cl.closureDate >= params.dateFromIso &&
              cl.closureDate <= params.dateToIso,
          ),
          activeAllocations,
          appointments: matchedAppts,
          patients: s.patients.filter((p) => patIdSet.has(p.id)),
          queueEntries: (s.queueEntries ?? []).filter((q) =>
            apptIdSet.has(q.appointmentId),
          ),
        };
      },
      async listPendingChangeRequests(params) {
        let filtered = [...s.changeRequests];
        if (params.requestType) {
          filtered = filtered.filter((c) => c.requestType === params.requestType);
        }
        if (params.status) {
          filtered = filtered.filter((c) => c.status === params.status);
        }
        if (params.assignedConsultantIdFilter) {
          filtered = filtered.filter((c) => {
            const appt = s.appointments.find((a) => a.id === c.appointmentId);
            return (
              appt?.assignedConsultantId === params.assignedConsultantIdFilter
            );
          });
        }
        filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = filtered.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        );
        return {
          totalCount: filtered.length,
          items: sliced
            .map((cr) => {
              const appointment = s.appointments.find(
                (a) => a.id === cr.appointmentId,
              );
              if (!appointment) return null;
              const patient =
                s.patients.find((p) => p.id === appointment.patientId) ?? null;
              const speciality =
                s.specialities.find((sp) => sp.id === appointment.specialityId) ??
                null;
              const cid =
                appointment.assignedConsultantId ??
                appointment.requestedConsultantId;
              const consultant = cid
                ? s.consultants.find((c) => c.id === cid) ?? null
                : null;
              const activeAllocation =
                s.allocations.find(
                  (al) =>
                    al.appointmentId === appointment.id &&
                    al.allocationStatus === 'ACTIVE',
                ) ?? null;
              return {
                changeRequest: cr,
                appointment,
                patient,
                speciality,
                consultant,
                activeAllocation,
              };
            })
            .filter((v): v is NonNullable<typeof v> => v !== null),
        };
      },
      async findChangeRequestById(id) {
        return s.changeRequests.find((c) => c.id === id) ?? null;
      },
      async updateChangeRequestReview(input) {
        const idx = s.changeRequests.findIndex(
          (c) =>
            c.id === input.changeRequestId &&
            c.version === input.expectedVersion &&
            c.status === 'PENDING',
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Change request version conflict or already resolved.',
          });
        }
        const curr = s.changeRequests[idx]!;
        const updated: PatientChangeRequestEntity = {
          ...curr,
          status: input.nextStatus,
          reviewedByStaffId: input.reviewedByStaffId,
          reviewedAt: input.reviewedAt,
          resolvedAt: input.reviewedAt,
          updatedAt: input.reviewedAt,
          version: curr.version + 1,
        };
        s.changeRequests[idx] = updated;
        return updated;
      },
      async createRescheduleProposal(input) {
        const created: RescheduleProposalEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          proposedConsultantId: input.proposedConsultantId,
          allocationMode: input.allocationMode,
          proposedDate: input.proposedDate,
          proposedSession: input.proposedSession,
          proposedStartAt: input.proposedStartAt,
          proposedEndAt: input.proposedEndAt,
          status: 'PENDING_PATIENT_RESPONSE',
          proposedByStaffId: input.proposedByStaffId,
          expiresAt: input.expiresAt,
          patientRespondedAt: null,
          createdAt: new Date('2026-11-25T11:00:00.000Z'),
          version: 1,
        };
        s.rescheduleProposals.push(created);
        return created;
      },
      async supersedePendingProposalsForAppointment(appointmentId) {
        let count = 0;
        s.rescheduleProposals = s.rescheduleProposals.map((p) => {
          if (
            p.appointmentId === appointmentId &&
            p.status === 'PENDING_PATIENT_RESPONSE'
          ) {
            count += 1;
            return { ...p, status: 'SUPERSEDED', version: p.version + 1 };
          }
          return p;
        });
        return count;
      },
      async withdrawRescheduleProposal(input) {
        const idx = s.rescheduleProposals.findIndex(
          (p) =>
            p.id === input.proposalId &&
            p.version === input.expectedVersion &&
            p.status === 'PENDING_PATIENT_RESPONSE',
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Proposal withdrawal conflict.',
          });
        }
        const curr = s.rescheduleProposals[idx]!;
        const updated: RescheduleProposalEntity = {
          ...curr,
          status: 'SUPERSEDED',
          version: curr.version + 1,
        };
        s.rescheduleProposals[idx] = updated;
        return updated;
      },
      async appendOperationalNote(input) {
        if (!s.operationalNotes) s.operationalNotes = [];
        const author = s.admin.staffAccounts.find(
          (sa) => sa.id === input.createdByStaffId,
        );
        const created: AppointmentOperationalNoteEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          noteCategory: input.noteCategory,
          noteText: input.noteText,
          createdByStaffId: input.createdByStaffId,
          createdByStaffName: author?.fullName ?? null,
          createdAt: input.createdAt,
        };
        s.operationalNotes.push(created);
        return created;
      },
      async updatePatientContactWithOptimisticLock(input) {
        const idx = s.patients.findIndex(
          (p) => p.id === input.patientId && p.version === input.expectedVersion,
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Patient contact version conflict.',
          });
        }
        const curr = s.patients[idx]!;
        const updated: PatientContactEntity = {
          ...curr,
          fullName: input.fullName ?? curr.fullName,
          phoneE164: input.phoneE164 ?? curr.phoneE164,
          phoneLast4: input.phoneLast4 ?? curr.phoneLast4,
          email: input.email !== undefined ? input.email : curr.email,
          preferredLanguage: input.preferredLanguage ?? curr.preferredLanguage,
          isRepresentedPatient:
            input.isRepresentedPatient ?? curr.isRepresentedPatient,
          representativeName:
            input.representativeName !== undefined
              ? input.representativeName
              : curr.representativeName,
          representativeRelationship:
            input.representativeRelationship !== undefined
              ? input.representativeRelationship
              : curr.representativeRelationship,
          updatedAt: new Date(),
          version: curr.version + 1,
        };
        s.patients[idx] = updated;
        return updated;
      },
      async findQueueEntryByAppointmentId(appointmentId) {
        const list = (s.queueEntries ?? []).filter(
          (q) => q.appointmentId === appointmentId,
        );
        return list[list.length - 1] ?? null;
      },
      async listDailyQueueWorkspace(params) {
        const effectiveConsultantId =
          params.assignedConsultantIdFilter ?? params.consultantId;
        const qList = (s.queueEntries ?? []).filter((q) => {
          if (q.queueDateIst !== params.queueDateIst) return false;
          if (params.sessionId && q.sessionId !== params.sessionId) return false;
          if (effectiveConsultantId && q.consultantId !== effectiveConsultantId) {
            return false;
          }
          if (params.queueStatus && q.queueStatus !== params.queueStatus) return false;
          return true;
        });
        qList.sort((a, b) => a.queueNumber - b.queueNumber);

        const queueRows = qList
          .map((q) => {
            const appointment = s.appointments.find(
              (a) => a.id === q.appointmentId,
            );
            if (!appointment) return null;
            const patient =
              s.patients.find((p) => p.id === appointment.patientId) ?? null;
            const speciality =
              s.specialities.find((sp) => sp.id === appointment.specialityId) ??
              null;
            const cid =
              appointment.assignedConsultantId ??
              appointment.requestedConsultantId;
            const consultant = cid
              ? s.consultants.find((c) => c.id === cid) ?? null
              : null;
            return {
              queueEntry: q,
              appointment,
              patient,
              speciality,
              consultant,
            };
          })
          .filter((v): v is NonNullable<typeof v> => v !== null);

        const todayAllocApptIds = new Set(
          s.allocations
            .filter((al) => {
              if (al.allocationStatus !== 'ACTIVE') return false;
              if (al.slotDate !== params.queueDateIst) return false;
              if (params.sessionId && al.sessionId !== params.sessionId) return false;
              if (effectiveConsultantId && al.consultantId !== effectiveConsultantId) {
                return false;
              }
              return true;
            })
            .map((al) => al.appointmentId),
        );

        const awaitingCheckIn = s.appointments
          .filter(
            (a) => todayAllocApptIds.has(a.id) && a.status === 'CONFIRMED',
          )
          .map((a) => {
            const patient =
              s.patients.find((p) => p.id === a.patientId) ?? null;
            const speciality =
              s.specialities.find((sp) => sp.id === a.specialityId) ?? null;
            const cid = a.assignedConsultantId ?? a.requestedConsultantId;
            const consultant = cid
              ? s.consultants.find((c) => c.id === cid) ?? null
              : null;
            return {
              appointment: a,
              patient,
              speciality,
              consultant,
              pendingChangeRequestCount: 0,
              pendingRescheduleProposalCount: 0,
              queueEntry: null,
            };
          });

        return { queueRows, awaitingCheckIn };
      },
      async checkInToDailyQueue(input) {
        if (!s.queueEntries) s.queueEntries = [];
        const hasActive = s.queueEntries.some(
          (q) =>
            q.appointmentId === input.appointmentId &&
            (q.queueStatus === 'CHECKED_IN' || q.queueStatus === 'CALLED'),
        );
        if (hasActive) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Duplicate active queue entry.',
          });
        }
        const sameScope = s.queueEntries.filter(
          (q) =>
            q.queueDateIst === input.queueDateIst &&
            q.scopeKey === input.scopeKey,
        );
        const maxNum = sameScope.reduce(
          (max, q) => Math.max(max, q.queueNumber),
          0,
        );
        const created: AppointmentQueueEntryEntity = {
          id: makeUuid(seq++),
          appointmentId: input.appointmentId,
          queueDateIst: input.queueDateIst,
          sessionId: input.sessionId,
          consultantId: input.consultantId,
          scopeKey: input.scopeKey,
          queueNumber: maxNum + 1,
          queueStatus: 'CHECKED_IN',
          checkedInAt: input.checkedInAt,
          checkedInByStaffId: input.checkedInByStaffId,
          calledAt: null,
          completedAt: null,
          createdAt: input.checkedInAt,
          updatedAt: input.checkedInAt,
          version: 1,
        };
        s.queueEntries.push(created);
        return created;
      },
      async updateQueueEntryStatus(input) {
        if (!s.queueEntries) s.queueEntries = [];
        const idx = s.queueEntries.findIndex(
          (q) =>
            q.id === input.queueEntryId && q.version === input.expectedVersion,
        );
        if (idx === -1) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Queue entry version conflict.',
          });
        }
        const curr = s.queueEntries[idx]!;
        const updated: AppointmentQueueEntryEntity = {
          ...curr,
          queueStatus: input.nextStatus,
          calledAt:
            input.calledAt !== undefined ? input.calledAt : curr.calledAt,
          completedAt:
            input.completedAt !== undefined
              ? input.completedAt
              : curr.completedAt,
          updatedAt: new Date(),
          version: curr.version + 1,
        };
        s.queueEntries[idx] = updated;
        return updated;
      },
      async listEnquiriesDirectory(params) {
        let list = [...s.enquiries];
        if (params.status) list = list.filter((e) => e.status === params.status);
        if (params.category) {
          list = list.filter((e) => e.category === params.category);
        }
        if (params.assignedStaffId) {
          list = list.filter((e) => e.assignedStaffId === params.assignedStaffId);
        }
        if (params.search?.trim()) {
          const term = params.search.trim().toLowerCase();
          list = list.filter(
            (e) =>
              e.referenceCode.toLowerCase().includes(term) ||
              e.contactName.toLowerCase().includes(term),
          );
        }
        list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = list.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        );
        return {
          totalCount: list.length,
          items: sliced.map((e) => ({
            enquiry: e,
            assignedStaffName: e.assignedStaffId
              ? s.admin.staffAccounts.find((sa) => sa.id === e.assignedStaffId)
                  ?.fullName ?? null
              : null,
          })),
        };
      },
      async findEnquiryDossier(enquiryId) {
        const enquiry = s.enquiries.find((e) => e.id === enquiryId);
        if (!enquiry) return null;
        return {
          enquiry,
          assignedStaffName: enquiry.assignedStaffId
            ? s.admin.staffAccounts.find((sa) => sa.id === enquiry.assignedStaffId)
                ?.fullName ?? null
            : null,
          statusHistory: s.enquiryHistory
            .filter((h) => h.enquiryId === enquiryId)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          responses: (s.enquiryResponses ?? [])
            .filter((r) => r.enquiryId === enquiryId)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
        };
      },
      async appendEnquiryResponse(input) {
        if (!s.enquiryResponses) s.enquiryResponses = [];
        const staff = s.admin.staffAccounts.find(
          (sa) => sa.id === input.recordedByStaffId,
        );
        const created: EnquiryResponseEntity = {
          id: makeUuid(seq++),
          enquiryId: input.enquiryId,
          responseChannel: input.responseChannel,
          responseSummary: input.responseSummary,
          deliveryStatus: input.deliveryStatus,
          recordedByStaffId: input.recordedByStaffId,
          recordedByStaffName: staff?.fullName ?? null,
          createdAt: input.createdAt,
        };
        s.enquiryResponses.push(created);
        return created;
      },
      async listOperationalSpecialities() {
        return s.specialities.filter((sp) => sp.isActive);
      },
      async listOperationalConsultants() {
        return s.consultants.filter((c) => c.isActive);
      },
      async listAssignableStaffAccounts() {
        return s.admin.staffAccounts
          .filter((sa) => sa.accountStatus === 'ACTIVE')
          .map((sa) => {
            const roleIds = s.admin.staffRoles
              .filter((sr) => sr.staffId === sa.id && sr.revokedAt === null)
              .map((sr) => sr.roleId);
            const roleCodes = s.admin.roles
              .filter((r) => roleIds.includes(r.id))
              .map((r) => r.code);
            return {
              id: sa.id,
              fullName: sa.fullName,
              roleCodes,
            };
          });
      },
      async getAppointmentOperationalReport(params) {
        const rangeAppts = s.appointments.filter(
          (a) =>
            a.preferredDate >= params.dateFromIso &&
            a.preferredDate <= params.dateToIso,
        );
        const byStatusMap = new Map<AppointmentEntity['status'], number>();
        const bySourceMap = new Map<AppointmentEntity['requestSource'], number>();
        for (const a of rangeAppts) {
          byStatusMap.set(a.status, (byStatusMap.get(a.status) ?? 0) + 1);
          bySourceMap.set(
            a.requestSource,
            (bySourceMap.get(a.requestSource) ?? 0) + 1,
          );
        }
        return {
          state: 'available',
          timezone: 'Asia/Kolkata',
          dateFromIso: params.dateFromIso,
          dateToIso: params.dateToIso,
          generatedAtIso: params.generatedAt.toISOString(),
          totals: {
            totalRequests: rangeAppts.length,
            confirmed: byStatusMap.get('CONFIRMED') ?? 0,
            checkedIn: byStatusMap.get('CHECKED_IN') ?? 0,
            completed: byStatusMap.get('COMPLETED') ?? 0,
            cancelled: byStatusMap.get('CANCELLED') ?? 0,
            declined: byStatusMap.get('DECLINED') ?? 0,
            noShow: byStatusMap.get('NO_SHOW') ?? 0,
            expired: byStatusMap.get('EXPIRED') ?? 0,
            pendingReview:
              (byStatusMap.get('REQUESTED') ?? 0) +
              (byStatusMap.get('UNDER_REVIEW') ?? 0),
            rescheduleProposed: byStatusMap.get('RESCHEDULE_PROPOSED') ?? 0,
          },
          byStatus: Array.from(byStatusMap.entries()).map(([status, count]) => ({
            status,
            count,
          })),
          bySource: Array.from(bySourceMap.entries()).map(([source, count]) => ({
            source,
            count,
          })),
          bySpeciality: s.specialities.map((sp) => {
            const list = rangeAppts.filter((a) => a.specialityId === sp.id);
            return {
              specialityId: sp.id,
              specialityName: sp.name,
              total: list.length,
              confirmedOrProgressed: list.filter((a) =>
                ['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'].includes(
                  a.status,
                ),
              ).length,
              completed: list.filter((a) => a.status === 'COMPLETED').length,
              cancelled: list.filter((a) => a.status === 'CANCELLED').length,
              noShow: list.filter((a) => a.status === 'NO_SHOW').length,
            };
          }),
          byConsultant: s.consultants.map((c) => {
            const list = rangeAppts.filter(
              (a) => a.assignedConsultantId === c.id,
            );
            return {
              consultantId: c.id,
              consultantName: c.approvedTitle
                ? `${c.approvedTitle} ${c.fullName}`
                : c.fullName,
              assignedTotal: list.length,
              completed: list.filter((a) => a.status === 'COMPLETED').length,
              noShow: list.filter((a) => a.status === 'NO_SHOW').length,
            };
          }),
          changeRequestsSummary: {
            pending: s.changeRequests.filter((c) => c.status === 'PENDING').length,
            approved: s.changeRequests.filter((c) => c.status === 'APPROVED').length,
            declined: s.changeRequests.filter((c) => c.status === 'DECLINED').length,
          },
          enquiriesSummary: {
            total: s.enquiries.length,
            open: s.enquiries.filter(
              (e) => e.status === 'RECEIVED' || e.status === 'UNDER_REVIEW',
            ).length,
            responded: s.enquiries.filter((e) => e.status === 'RESPONDED').length,
            closed: s.enquiries.filter((e) => e.status === 'CLOSED').length,
            spam: s.enquiries.filter((e) => e.status === 'SPAM').length,
          },
        };
      },
    },
    consultantGovernance: buildInMemoryConsultantGovernanceRepository(
      s,
      () => makeUuid(seq++),
    ),
    cmsContent: buildInMemoryCmsContentRepository(
      s,
      () => makeUuid(seq++),
    ),
    knowledge: buildInMemoryKnowledgeRepository(
      s,
      () => makeUuid(seq++),
    ),
    assistant: buildInMemoryAssistantRepository(
      (s as typeof s & { assistant?: InMemoryAssistantDbState }).assistant ??
        fallbackAssistantState,
      () => makeUuid(seq++),
    ),
    communications: buildInMemoryCommunicationRepository(
      (s as typeof s & { communications?: InMemoryCommunicationDbState }).communications ??
        fallbackCommunicationState,
      s.outbox,
      () => makeUuid(seq++),
    ),
    governance: buildInMemoryGovernanceRepository(
      (s as typeof s & { governance?: InMemoryGovernanceDbState }).governance ??
        fallbackGovernanceState,
      (s as typeof s & { assistant?: InMemoryAssistantDbState }).assistant ??
        fallbackAssistantState,
      () => makeUuid(seq++),
    ),
  });

  let fallbackAssistantState: InMemoryAssistantDbState =
    createDefaultInMemoryAssistantState();
  let fallbackCommunicationState: InMemoryCommunicationDbState =
    initialState.communications ?? createDefaultInMemoryCommunicationState();
  let fallbackGovernanceState: InMemoryGovernanceDbState =
    initialState.governance ?? createDefaultInMemoryGovernanceState();

  return {
    get uow(): UnitOfWorkManager {
      return this;
    },
    get state() {
      return committedState;
    },
    get assistantState() {
      return fallbackAssistantState;
    },
    get communicationState() {
      return committedState.communications ?? fallbackCommunicationState;
    },
    get governanceState() {
      return committedState.governance ?? fallbackGovernanceState;
    },
    getReadRepositories() {
      return buildRepos(committedState);
    },
    async inTransaction(_options, work) {
      const staged = cloneState(committedState);
      const stagedAssistant = structuredClone(fallbackAssistantState);
      const stagedCommunications = structuredClone(
        staged.communications ?? fallbackCommunicationState,
      );
      const stagedGovernance = structuredClone(
        staged.governance ?? fallbackGovernanceState,
      );
      (staged as typeof staged & { assistant?: InMemoryAssistantDbState }).assistant =
        stagedAssistant;
      (
        staged as typeof staged & {
          communications?: InMemoryCommunicationDbState;
        }
      ).communications = stagedCommunications;
      (
        staged as typeof staged & {
          governance?: InMemoryGovernanceDbState;
        }
      ).governance = stagedGovernance;
      const result = await work(buildRepos(staged));
      for (const key of Object.keys(staged) as Array<keyof InMemoryDatabaseState>) {
        (committedState as unknown as Record<string, unknown>)[key as string] = staged[key];
      }
      fallbackAssistantState = stagedAssistant;
      fallbackCommunicationState = stagedCommunications;
      fallbackGovernanceState = stagedGovernance;
      return result;
    },
  };
}

export function createTestNotificationProviders(options?: {
  readonly operational?: boolean;
}): {
  readonly registry: NotificationProviderRegistry;
  readonly capturedOtps: VerificationOtpDispatchRequest[];
} {
  const capturedOtps: VerificationOtpDispatchRequest[] = [];
  const operational = options?.operational ?? false;

  const registry = new NotificationProviderRegistry([
    {
      capability: {
        channel: 'sms',
        category: 'verification_otp',
        isConfigured: operational,
        isApprovedForUse: operational,
        providerName: operational ? 'test-sms-capture' : 'unconfigured-sms',
      },
      async sendVerificationOtp(req) {
        if (!operational) {
          return { delivered: false, deliveryState: 'PROVIDER_UNAVAILABLE' };
        }
        capturedOtps.push(req);
        return { delivered: true, deliveryState: 'DISPATCHED' };
      },
    },
  ]);

  return { registry, capturedOtps };
}

export async function makeTestFingerprintHelper(
  fields: Record<string, string | null>,
): Promise<string> {
  return computeIdempotencyRequestFingerprint(fields);
}
