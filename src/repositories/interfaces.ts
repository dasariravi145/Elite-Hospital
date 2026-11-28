import type {
  ActorType,
  AppointmentAccessTokenEntity,
  AppointmentAccessTokenPurpose,
  AppointmentAllocationEntity,
  AppointmentEntity,
  AppointmentIdempotencyEntity,
  AppointmentLifecycleStatus,
  AppointmentRequestSource,
  AppointmentStatusHistoryEntity,
  AuditEventEntity,
  CommunicationPreferencesEntity,
  ConsultantEntity,
  ConsultantScheduleEntity,
  ConsultationSessionPreference,
  ConsultationTypeCode,
  EnquiryCategoryCode,
  EnquiryEntity,
  EnquiryStatusCode,
  EnquiryStatusHistoryEntity,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  LegalDocumentVersionEntity,
  NotificationOutboxEntity,
  OutboxAggregateType,
  OutboxEventType,
  PatientAccessOperation,
  PatientAccessSessionEntity,
  PatientChangeRequestEntity,
  PatientChangeRequestType,
  PatientContactEntity,
  PrivacyAcknowledgementEntity,
  RescheduleProposalEntity,
  SpecialityEntity,
  ScheduleExceptionEntity,
  VerificationChallengeEntity,
} from '@/domain/appointments/types';
import type { TransactionIsolationLevel } from '@/database/transactions';
import type {
  AdminOperationalQueryRepository,
  AuthenticationAttemptRepository,
  ConsultantGovernanceRepository,
  PasswordResetTokenRepository,
  ReceptionOperationsRepository,
  RoleRepository,
  StaffAccountRepository,
  StaffCredentialRepository,
  StaffInvitationRepository,
  StaffMfaRepository,
  StaffSessionRepository,
  SystemBootstrapLockRepository,
} from '@/repositories/admin-interfaces';
import type { AssistantRepository } from '@/repositories/assistant-interfaces';
import type { CmsContentRepository } from '@/repositories/cms-interfaces';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';
import type { GovernanceOperationsRepository } from '@/repositories/governance-interfaces';
import type { KnowledgeRepository } from '@/repositories/knowledge-interfaces';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export interface PaginationParams {
  readonly limit: number;
  readonly offset: number;
}

export interface HospitalSettingsRepository {
  getByHospitalKey(hospitalKey: string): Promise<HospitalSettingsRecord | null>;
}

export interface SpecialityRepository {
  findById(id: string): Promise<SpecialityEntity | null>;
  findBySlug(slug: SpecialitySlug): Promise<SpecialityEntity | null>;
  listPublicActive(): Promise<ReadonlyArray<SpecialityEntity>>;
}

export interface ConsultantRepository {
  findById(id: string): Promise<ConsultantEntity | null>;
  findBySlug(slug: string): Promise<ConsultantEntity | null>;
  listPublished(
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<ConsultantEntity>>;
  listPublishedBySpeciality(
    specialityId: string,
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<ConsultantEntity>>;
  lockConsultantForAllocation(consultantId: string): Promise<void>;
}

export interface ConsultantScheduleRepository {
  findApprovedByConsultant(
    consultantId: string,
  ): Promise<ReadonlyArray<ConsultantScheduleEntity>>;
}

export interface ScheduleExceptionRepository {
  findApprovedForConsultantAndDate(
    consultantId: string,
    isoDate: string,
  ): Promise<ReadonlyArray<ScheduleExceptionEntity>>;
}

export interface HospitalClosureRepository {
  findApprovedForDate(isoDate: string): Promise<ReadonlyArray<HospitalClosureEntity>>;
}

export interface LegalDocumentVersionRepository {
  findByTypeAndVersion(
    documentType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility',
    versionTag: string,
  ): Promise<LegalDocumentVersionEntity | null>;
}

export interface PatientRepository {
  findById(id: string): Promise<PatientContactEntity | null>;
  findByPhoneE164(phoneE164: string): Promise<ReadonlyArray<PatientContactEntity>>;
  create(input: {
    readonly fullName: string;
    readonly phoneE164: string;
    readonly phoneLast4: string;
    readonly email: string | null;
    readonly preferredLanguage: Locale;
    readonly isRepresentedPatient: boolean;
    readonly representativeName: string | null;
    readonly representativeRelationship: string | null;
  }): Promise<PatientContactEntity>;
  anonymize(
    patientId: string,
    anonymizedAt: Date,
    expectedVersion: number,
  ): Promise<void>;
}

export interface PrivacyAcknowledgementRepository {
  record(input: {
    readonly patientId: string | null;
    readonly enquiryReferenceId: string | null;
    readonly legalDocumentVersionId: string;
    readonly processingPurpose: PrivacyAcknowledgementEntity['processingPurpose'];
    readonly acknowledgementType: PrivacyAcknowledgementEntity['acknowledgementType'];
    readonly consentState: PrivacyAcknowledgementEntity['consentState'];
    readonly language: Locale;
  }): Promise<PrivacyAcknowledgementEntity>;
}

export interface CommunicationPreferenceRepository {
  findByPatientId(patientId: string): Promise<CommunicationPreferencesEntity | null>;
  upsertForPatient(input: {
    readonly patientId: string;
    readonly allowPhoneCalls: boolean;
    readonly allowSms: boolean;
    readonly allowEmail: boolean;
    readonly allowWhatsappTransactional: boolean;
    readonly allowMarketingCommunications: boolean;
    readonly preferredLanguage: Locale;
    readonly consentVersion: string;
  }): Promise<CommunicationPreferencesEntity>;
}

export interface AppointmentRepository {
  findById(id: string): Promise<AppointmentEntity | null>;
  findByReferenceCode(referenceCode: string): Promise<AppointmentEntity | null>;
  listByPatientId(
    patientId: string,
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<AppointmentEntity>>;
  listForAdmin(params: {
    readonly status?: AppointmentLifecycleStatus;
    readonly specialityId?: string;
    readonly preferredDate?: string;
    readonly pagination: PaginationParams;
  }): Promise<ReadonlyArray<AppointmentEntity>>;
  create(input: {
    readonly referenceCode: string;
    readonly patientId: string;
    readonly specialityId: string;
    readonly requestedConsultantId: string | null;
    readonly assignedConsultantId: string | null;
    readonly consultationType: ConsultationTypeCode;
    readonly requestSource: AppointmentRequestSource;
    readonly preferredDate: string;
    readonly preferredSession: ConsultationSessionPreference;
    readonly status: AppointmentLifecycleStatus;
    readonly privacyAcknowledgementId: string;
    readonly patientFacingMessage: LocalizedText;
    readonly preferredLanguage: Locale;
    readonly createdAt?: Date;
  }): Promise<AppointmentEntity>;
  updateWithOptimisticLock(input: {
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly patch: {
      readonly status: AppointmentLifecycleStatus;
      readonly assignedConsultantId?: string | null;
      readonly confirmedStartAt?: Date | null;
      readonly confirmedEndAt?: Date | null;
      readonly receptionVerifiedBy?: string | null;
      readonly patientFacingMessage?: LocalizedText | null;
      readonly confirmedAt?: Date | null;
      readonly cancelledAt?: Date | null;
      readonly completedAt?: Date | null;
    };
  }): Promise<AppointmentEntity>;
}

export interface AppointmentStatusHistoryRepository {
  append(input: {
    readonly appointmentId: string;
    readonly previousStatus: AppointmentLifecycleStatus | null;
    readonly newStatus: AppointmentLifecycleStatus;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly patientFacingMessage: LocalizedText | null;
    readonly correlationId: string;
  }): Promise<AppointmentStatusHistoryEntity>;
  listByAppointmentId(
    appointmentId: string,
  ): Promise<ReadonlyArray<AppointmentStatusHistoryEntity>>;
}

export interface AppointmentAllocationRepository {
  findActiveByAppointmentId(
    appointmentId: string,
  ): Promise<AppointmentAllocationEntity | null>;
  countActiveForConsultantSession(
    consultantId: string,
    slotDate: string,
    sessionId: 'morning' | 'evening',
  ): Promise<number>;
  hasOverlappingActiveExactAllocation(
    consultantId: string,
    confirmedStartAt: Date,
    confirmedEndAt: Date,
  ): Promise<boolean>;
  createActiveAllocation(input: {
    readonly appointmentId: string;
    readonly consultantId: string;
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly slotDate: string;
    readonly sessionId: 'morning' | 'evening';
    readonly confirmedStartAt: Date;
    readonly confirmedEndAt: Date;
    readonly capacityResourceRef: string | null;
    readonly approvedCapacitySnapshot: number | null;
  }): Promise<AppointmentAllocationEntity>;
  releaseActiveAllocation(
    appointmentId: string,
    releasedAt: Date,
    expectedVersion: number,
  ): Promise<AppointmentAllocationEntity | null>;
}

export interface AppointmentAccessTokenRepository {
  create(input: {
    readonly appointmentId: string;
    readonly purpose: AppointmentAccessTokenPurpose;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<AppointmentAccessTokenEntity>;
  findByTokenHash(tokenHash: string): Promise<AppointmentAccessTokenEntity | null>;
  markConsumed(tokenId: string, consumedAt: Date): Promise<void>;
  revokeActiveForAppointment(
    appointmentId: string,
    revokedAt: Date,
  ): Promise<void>;
}

export interface IdempotencyRepository {
  findByScopeAndKey(
    operationScope: string,
    idempotencyKey: string,
  ): Promise<AppointmentIdempotencyEntity | null>;
  tryAcquire(input: {
    readonly operationScope: string;
    readonly idempotencyKey: string;
    readonly requestFingerprint: string;
    readonly expiresAt: Date;
  }): Promise<{
    readonly acquired: boolean;
    readonly existing: AppointmentIdempotencyEntity | null;
  }>;
  markCompleted(id: string, appointmentId: string | null): Promise<void>;
  markFailed(id: string): Promise<void>;
}

export interface EnquiryRepository {
  findById(id: string): Promise<EnquiryEntity | null>;
  findByReferenceCode(referenceCode: string): Promise<EnquiryEntity | null>;
  create(input: {
    readonly referenceCode: string;
    readonly contactName: string;
    readonly phoneE164: string;
    readonly email: string | null;
    readonly category: EnquiryCategoryCode;
    readonly messageBody: string | null;
    readonly preferredLanguage: Locale;
    readonly privacyAcknowledgementId: string;
    readonly status: EnquiryStatusCode;
  }): Promise<EnquiryEntity>;
  updateStatusWithOptimisticLock(input: {
    readonly enquiryId: string;
    readonly expectedVersion: number;
    readonly nextStatus: EnquiryStatusCode;
    readonly assignedStaffId?: string | null;
  }): Promise<EnquiryEntity>;
  appendHistory(input: {
    readonly enquiryId: string;
    readonly previousStatus: EnquiryStatusCode | null;
    readonly newStatus: EnquiryStatusCode;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly correlationId: string;
  }): Promise<EnquiryStatusHistoryEntity>;
}

export interface NotificationOutboxRepository {
  enqueue(input: {
    readonly idempotencyKey: string;
    readonly eventType: OutboxEventType;
    readonly aggregateType: OutboxAggregateType;
    readonly aggregateId: string;
    readonly channel: NotificationOutboxEntity['channel'];
    readonly payload: Readonly<Record<string, unknown>>;
    readonly correlationId: string;
  }): Promise<NotificationOutboxEntity>;
  listPendingBatch(
    now: Date,
    limit: number,
  ): Promise<ReadonlyArray<NotificationOutboxEntity>>;
}

export interface AuditEventRepository {
  append(input: {
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly action: string;
    readonly resourceType: string;
    readonly resourceId: string | null;
    readonly correlationId: string;
    readonly sanitizedChangeMetadata: Readonly<
      Record<string, string | number | boolean | null>
    >;
    readonly outcome: 'success' | 'denied' | 'error';
    readonly ipHash?: string | null;
  }): Promise<AuditEventEntity>;
  listByResource(
    resourceType: string,
    resourceId: string,
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<AuditEventEntity>>;
  querySanitizedEvents(params: {
    readonly actorId?: string;
    readonly action?: string;
    readonly resourceType?: string;
    readonly outcome?: 'success' | 'denied' | 'error';
    readonly correlationId?: string;
    readonly dateFrom?: Date;
    readonly dateTo?: Date;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<AuditEventEntity>;
    readonly totalCount: number;
  }>;
}

export interface VerificationChallengeRepository {
  create(input: {
    readonly appointmentId: string;
    readonly purpose: VerificationChallengeEntity['purpose'];
    readonly channel: VerificationChallengeEntity['channel'];
    readonly protectedDestination: string;
    readonly codeDigest: string;
    readonly maxAttempts: number;
    readonly deliveryState: VerificationChallengeEntity['deliveryState'];
    readonly correlationId: string;
    readonly expiresAt: Date;
  }): Promise<VerificationChallengeEntity>;
  findById(id: string): Promise<VerificationChallengeEntity | null>;
  findLatestForAppointment(
    appointmentId: string,
    purpose: VerificationChallengeEntity['purpose'],
  ): Promise<VerificationChallengeEntity | null>;
  revokePendingForAppointment(
    appointmentId: string,
    purpose: VerificationChallengeEntity['purpose'],
    revokedAt: Date,
  ): Promise<void>;
  incrementAttemptOrLock(input: {
    readonly challengeId: string;
    readonly now: Date;
  }): Promise<VerificationChallengeEntity | null>;
  markVerifiedAndConsume(input: {
    readonly challengeId: string;
    readonly now: Date;
  }): Promise<VerificationChallengeEntity | null>;
}

export interface PatientAccessSessionRepository {
  create(input: {
    readonly appointmentId: string;
    readonly challengeId: string | null;
    readonly tokenHash: string;
    readonly permittedOperations: ReadonlyArray<PatientAccessOperation>;
    readonly expiresAt: Date;
  }): Promise<PatientAccessSessionEntity>;
  findValidByTokenHash(
    tokenHash: string,
    now: Date,
  ): Promise<PatientAccessSessionEntity | null>;
  touchLastAccessed(sessionId: string, accessedAt: Date): Promise<void>;
  revokeByTokenHash(tokenHash: string, revokedAt: Date): Promise<boolean>;
  revokeActiveForAppointment(
    appointmentId: string,
    revokedAt: Date,
  ): Promise<void>;
}

export interface PatientChangeRequestRepository {
  findByIdempotencyKey(
    appointmentId: string,
    idempotencyKey: string,
  ): Promise<PatientChangeRequestEntity | null>;
  findPendingByAppointmentAndType(
    appointmentId: string,
    requestType: PatientChangeRequestType,
  ): Promise<PatientChangeRequestEntity | null>;
  create(input: {
    readonly appointmentId: string;
    readonly requestType: PatientChangeRequestType;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession:
      | PatientChangeRequestEntity['requestedAlternativeSession']
      | null;
    readonly idempotencyKey: string | null;
  }): Promise<PatientChangeRequestEntity>;
  listByAppointmentId(
    appointmentId: string,
  ): Promise<ReadonlyArray<PatientChangeRequestEntity>>;
}

export interface RescheduleProposalRepository {
  findById(id: string): Promise<RescheduleProposalEntity | null>;
  findLatestPendingByAppointment(
    appointmentId: string,
  ): Promise<RescheduleProposalEntity | null>;
  updateDecisionWithOptimisticLock(input: {
    readonly proposalId: string;
    readonly expectedVersion: number;
    readonly nextStatus: 'ACCEPTED' | 'DECLINED';
    readonly patientRespondedAt: Date;
  }): Promise<RescheduleProposalEntity>;
}

export interface RepositoryRegistry {
  readonly hospitalSettings: HospitalSettingsRepository;
  readonly specialities: SpecialityRepository;
  readonly consultants: ConsultantRepository;
  readonly consultantSchedules: ConsultantScheduleRepository;
  readonly scheduleExceptions: ScheduleExceptionRepository;
  readonly hospitalClosures: HospitalClosureRepository;
  readonly legalVersions: LegalDocumentVersionRepository;
  readonly patients: PatientRepository;
  readonly privacyAcknowledgements: PrivacyAcknowledgementRepository;
  readonly communicationPreferences: CommunicationPreferenceRepository;
  readonly appointments: AppointmentRepository;
  readonly statusHistory: AppointmentStatusHistoryRepository;
  readonly allocations: AppointmentAllocationRepository;
  readonly accessTokens: AppointmentAccessTokenRepository;
  readonly idempotency: IdempotencyRepository;
  readonly enquiries: EnquiryRepository;
  readonly outbox: NotificationOutboxRepository;
  readonly auditEvents: AuditEventRepository;
  readonly verificationChallenges: VerificationChallengeRepository;
  readonly patientAccessSessions: PatientAccessSessionRepository;
  readonly changeRequests: PatientChangeRequestRepository;
  readonly rescheduleProposals: RescheduleProposalRepository;
  readonly staffAccounts: StaffAccountRepository;
  readonly staffCredentials: StaffCredentialRepository;
  readonly roles: RoleRepository;
  readonly staffSessions: StaffSessionRepository;
  readonly staffInvitations: StaffInvitationRepository;
  readonly passwordResetTokens: PasswordResetTokenRepository;
  readonly staffMfa: StaffMfaRepository;
  readonly authenticationAttempts: AuthenticationAttemptRepository;
  readonly systemBootstrapLocks: SystemBootstrapLockRepository;
  readonly adminQueries: AdminOperationalQueryRepository;
  readonly receptionOps: ReceptionOperationsRepository;
  readonly consultantGovernance: ConsultantGovernanceRepository;
  readonly cmsContent: CmsContentRepository;
  readonly knowledge: KnowledgeRepository;
  readonly assistant: AssistantRepository;
  readonly communications: CommunicationRepository;
  readonly governance: GovernanceOperationsRepository;
}

export interface UnitOfWorkManager {
  getReadRepositories(): RepositoryRegistry;
  inTransaction<T>(
    options: {
      readonly correlationId: string;
      readonly isolationLevel?: TransactionIsolationLevel;
      readonly isIdempotent?: boolean;
    },
    work: (repos: RepositoryRegistry) => Promise<T>,
  ): Promise<T>;
}
