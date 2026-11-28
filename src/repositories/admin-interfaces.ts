import type {
  AuthAttemptOutcome,
  AuthAttemptType,
  AuthenticationAttemptEntity,
  PasswordResetTokenEntity,
  PermissionEntity,
  RoleEntity,
  StaffAccountEntity,
  StaffAccountStatus,
  StaffAssuranceLevel,
  StaffCredentialEntity,
  StaffInvitationDeliveryChannel,
  StaffInvitationEntity,
  StaffMfaCredentialEntity,
  StaffMfaRecoveryCodeEntity,
  StaffRoleAssignmentEntity,
  StaffSessionEntity,
  StaffTokenDeliveryState,
  SystemBootstrapLockEntity,
} from '@/domain/admin/types';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import type {
  AdminConsultantDossierDTO,
  AdminConsultantListItemDTO,
  AdminSpecialityGovernanceDTO,
  ConsolidatedScheduleCalendarDTO,
  ConsultantConsultationFeeEntity,
  ConsultantLeaveReasonCategory,
  ConsultantLeaveRequestEntity,
  ConsultantLeaveStatus,
  ConsultantOperationalStatus,
  ConsultantPublicationWorkflowState,
  ConsultantQualificationGovernanceEntity,
  ConsultantRegistrationVerificationState,
  ConsultantSchedulingMode,
  ConsultantSpecialityAssignmentEntity,
  ConsultationCapacityRuleEntity,
  ManagedMediaAssetEntity,
  ScheduleConflictTaskEntity,
  ScheduleConflictType,
} from '@/domain/admin/consultant-types';
import type {
  AppointmentAllocationEntity,
  AppointmentEntity,
  AppointmentLifecycleStatus,
  AppointmentOperationalNoteCategory,
  AppointmentOperationalNoteEntity,
  AppointmentOperationalReportDTO,
  AppointmentQueueEntryEntity,
  AppointmentQueueStatus,
  AppointmentRequestSource,
  AppointmentStatusHistoryEntity,
  ApprovalState,
  ConsultantEntity,
  ConsultantScheduleEntity,
  ConsultationSessionPreference,
  ConsultationTypeCode,
  EnquiryCategoryCode,
  EnquiryEntity,
  EnquiryResponseChannel,
  EnquiryResponseDeliveryStatus,
  EnquiryResponseEntity,
  EnquiryStatusCode,
  EnquiryStatusHistoryEntity,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  PatientChangeRequestEntity,
  PatientChangeRequestStatus,
  PatientChangeRequestType,
  PatientContactEntity,
  PublicationState,
  RescheduleProposalEntity,
  ScheduleExceptionEntity,
  SpecialityEntity,
} from '@/domain/appointments/types';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export interface AdminPaginationParams {
  readonly limit: number;
  readonly offset: number;
}

export interface StaffAccountRepository {
  findById(id: string): Promise<StaffAccountEntity | null>;
  findByNormalizedIdentifier(identifier: string): Promise<StaffAccountEntity | null>;
  findByWorkEmail(email: string): Promise<StaffAccountEntity | null>;
  listDirectory(params: {
    readonly search?: string;
    readonly status?: StaffAccountStatus;
    readonly roleCode?: string;
    readonly pagination: AdminPaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<{
      readonly account: StaffAccountEntity;
      readonly roles: ReadonlyArray<string>;
    }>;
    readonly totalCount: number;
  }>;
  create(input: {
    readonly fullName: string;
    readonly normalizedLoginIdentifier: string;
    readonly workEmail: string;
    readonly workPhoneE164: string | null;
    readonly accountStatus: StaffAccountStatus;
    readonly mfaRequired: boolean;
    readonly linkedConsultantId: string | null;
    readonly preferredLocale: Locale;
    readonly invitedAt: Date | null;
    readonly activatedAt: Date | null;
  }): Promise<StaffAccountEntity>;
  updateWithOptimisticLock(input: {
    readonly staffId: string;
    readonly expectedVersion: number;
    readonly fullName?: string;
    readonly workPhoneE164?: string | null;
    readonly preferredLocale?: Locale;
    readonly accountStatus?: StaffAccountStatus;
    readonly mfaRequired?: boolean;
    readonly mfaEnrolled?: boolean;
    readonly linkedConsultantId?: string | null;
    readonly lastLoginAt?: Date | null;
    readonly passwordChangedAt?: Date | null;
    readonly activatedAt?: Date | null;
    readonly suspendedAt?: Date | null;
    readonly disabledAt?: Date | null;
    readonly archivedAt?: Date | null;
  }): Promise<StaffAccountEntity>;
  countActiveStaffByRole(roleCode: string): Promise<number>;
}

export interface StaffCredentialRepository {
  findByStaffId(staffId: string): Promise<StaffCredentialEntity | null>;
  upsertCredential(input: {
    readonly staffId: string;
    readonly passwordHash: string;
    readonly hashAlgorithm: string;
    readonly hashParams: Readonly<Record<string, unknown>>;
    readonly passwordChangedAt: Date;
    readonly mustChangeOnNextLogin?: boolean;
  }): Promise<StaffCredentialEntity>;
}

export interface RoleRepository {
  findById(id: string): Promise<RoleEntity | null>;
  findByCode(code: string): Promise<RoleEntity | null>;
  listAllWithPermissions(): Promise<
    ReadonlyArray<{
      readonly role: RoleEntity;
      readonly permissions: ReadonlyArray<AdminPermissionCode>;
      readonly activeStaffCount: number;
    }>
  >;
  listPermissionsCatalog(): Promise<ReadonlyArray<PermissionEntity>>;
  listRolesForStaff(staffId: string): Promise<ReadonlyArray<StaffRoleAssignmentEntity>>;
  listEffectivePermissionCodesForStaff(
    staffId: string,
  ): Promise<{
    readonly roleCodes: ReadonlyArray<string>;
    readonly permissions: ReadonlyArray<AdminPermissionCode>;
    readonly anyRoleRequiresMfa: boolean;
  }>;
  replaceStaffRoles(input: {
    readonly staffId: string;
    readonly nextRoleCodes: ReadonlyArray<string>;
    readonly assignedByStaffId: string | null;
    readonly now: Date;
  }): Promise<ReadonlyArray<StaffRoleAssignmentEntity>>;
}

export interface StaffSessionRepository {
  create(input: {
    readonly staffId: string;
    readonly tokenHash: string;
    readonly assuranceLevel: StaffAssuranceLevel;
    readonly mfaVerified: boolean;
    readonly mfaVerifiedAt: Date | null;
    readonly lastAuthenticatedAt: Date;
    readonly idleExpiresAt: Date;
    readonly absoluteExpiresAt: Date;
    readonly createdByIpHash: string | null;
  }): Promise<StaffSessionEntity>;
  findValidByTokenHash(tokenHash: string, now: Date): Promise<StaffSessionEntity | null>;
  findById(sessionId: string): Promise<StaffSessionEntity | null>;
  listActiveForStaff(
    staffId: string,
    now: Date,
  ): Promise<ReadonlyArray<StaffSessionEntity>>;
  touchActivity(input: {
    readonly sessionId: string;
    readonly now: Date;
    readonly nextIdleExpiresAt: Date;
  }): Promise<void>;
  revokeById(input: {
    readonly sessionId: string;
    readonly revokedAt: Date;
    readonly reason: string;
  }): Promise<boolean>;
  revokeByTokenHash(input: {
    readonly tokenHash: string;
    readonly revokedAt: Date;
    readonly reason: string;
  }): Promise<boolean>;
  revokeAllForStaff(input: {
    readonly staffId: string;
    readonly excludeSessionId?: string;
    readonly revokedAt: Date;
    readonly reason: string;
  }): Promise<number>;
  enforceMaxConcurrentSessions(input: {
    readonly staffId: string;
    readonly maxActiveSessions: number;
    readonly now: Date;
  }): Promise<void>;
}

export interface StaffInvitationRepository {
  create(input: {
    readonly staffId: string;
    readonly tokenHash: string;
    readonly invitedEmail: string;
    readonly intendedRoleCode: string;
    readonly invitedByStaffId: string | null;
    readonly deliveryChannel: StaffInvitationDeliveryChannel;
    readonly deliveryState: StaffTokenDeliveryState;
    readonly expiresAt: Date;
  }): Promise<StaffInvitationEntity>;
  findLatestForStaff(staffId: string): Promise<StaffInvitationEntity | null>;
  findByTokenHash(tokenHash: string): Promise<StaffInvitationEntity | null>;
  consumeAtomicallyByTokenHash(input: {
    readonly tokenHash: string;
    readonly acceptedAt: Date;
  }): Promise<StaffInvitationEntity | null>;
  revokeActiveForStaff(staffId: string, revokedAt: Date): Promise<void>;
}

export interface PasswordResetTokenRepository {
  create(input: {
    readonly staffId: string;
    readonly tokenHash: string;
    readonly deliveryChannel: StaffInvitationDeliveryChannel;
    readonly requestedByStaffId: string | null;
    readonly expiresAt: Date;
  }): Promise<PasswordResetTokenEntity>;
  consumeAtomicallyByTokenHash(input: {
    readonly tokenHash: string;
    readonly now: Date;
  }): Promise<PasswordResetTokenEntity | null>;
  revokeActiveForStaff(staffId: string, revokedAt: Date): Promise<void>;
}

export interface StaffMfaRepository {
  findByStaffId(staffId: string): Promise<StaffMfaCredentialEntity | null>;
  upsertPendingTotpSecret(input: {
    readonly staffId: string;
    readonly encryptedSecretEnvelope: string;
    readonly keyVersion: string;
    readonly now: Date;
  }): Promise<StaffMfaCredentialEntity>;
  activateWithCounter(input: {
    readonly staffId: string;
    readonly matchedCounter: number;
    readonly verifiedAt: Date;
  }): Promise<StaffMfaCredentialEntity | null>;
  verifyAndAdvanceCounter(input: {
    readonly staffId: string;
    readonly matchedCounter: number;
  }): Promise<StaffMfaCredentialEntity | null>;
  revokeMfaForStaff(staffId: string, revokedAt: Date): Promise<boolean>;
  replaceRecoveryCodes(input: {
    readonly staffId: string;
    readonly codeHashes: ReadonlyArray<string>;
    readonly generationBatchId: string;
    readonly now: Date;
  }): Promise<ReadonlyArray<StaffMfaRecoveryCodeEntity>>;
  consumeRecoveryCodeAtomically(input: {
    readonly staffId: string;
    readonly codeHash: string;
    readonly consumedAt: Date;
  }): Promise<StaffMfaRecoveryCodeEntity | null>;
  countRemainingRecoveryCodes(staffId: string): Promise<number>;
}

export interface AuthenticationAttemptRepository {
  record(input: {
    readonly normalizedIdentifierHash: string;
    readonly staffId: string | null;
    readonly attemptType: AuthAttemptType;
    readonly outcome: AuthAttemptOutcome;
    readonly failureReasonCode: string | null;
    readonly ipHash: string | null;
    readonly correlationId: string;
  }): Promise<AuthenticationAttemptEntity>;
  countRecentFailuresForIdentifier(
    normalizedIdentifierHash: string,
    since: Date,
  ): Promise<number>;
}

export interface SystemBootstrapLockRepository {
  findByKey(bootstrapKey: string): Promise<SystemBootstrapLockEntity | null>;
  acquireOnce(input: {
    readonly bootstrapKey: string;
    readonly completedByStaffId: string;
    readonly correlationId: string;
  }): Promise<SystemBootstrapLockEntity | null>;
}

export interface AdminOperationalQueryRepository {
  getDashboardMetrics(istDateIso: string): Promise<{
    readonly awaitingReviewAppointments: number;
    readonly confirmedAppointmentsToday: number;
    readonly pendingRescheduleRequests: number;
    readonly pendingCancellationRequests: number;
    readonly openEnquiries: number;
    readonly activeVerifiedConsultants: number;
  }>;
  updateHospitalSettings(input: {
    readonly hospitalKey: string;
    readonly expectedVersion: number;
    readonly appointmentRequestsEnabled?: boolean;
    readonly onlineConsultationEnabled?: boolean;
    readonly bookingWindowDays?: number;
    readonly generalOpeningInfo?: LocalizedText;
    readonly generalOpdInfo?: LocalizedText;
  }): Promise<HospitalSettingsRecord>;
  searchAuthorisedAppointments(params: {
    readonly query: string;
    readonly assignedConsultantIdFilter?: string;
    readonly limit: number;
  }): Promise<
    ReadonlyArray<{
      readonly id: string;
      readonly referenceCode: string;
      readonly status: AppointmentLifecycleStatus;
      readonly preferredDate: string;
      readonly assignedConsultantId: string | null;
    }>
  >;
  searchConsultants(params: {
    readonly query: string;
    readonly limit: number;
  }): Promise<
    ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly fullName: string;
      readonly verificationStatus: string;
      readonly publicationStatus: string;
    }>
  >;
  searchSpecialities(params: {
    readonly query: string;
    readonly limit: number;
  }): Promise<
    ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly nameEn: string;
    }>
  >;
  searchEnquiries(params: {
    readonly query: string;
    readonly limit: number;
  }): Promise<
    ReadonlyArray<{
      readonly id: string;
      readonly referenceCode: string;
      readonly category: string;
      readonly status: string;
    }>
  >;
}

export interface HydratedAdminAppointmentRow {
  readonly appointment: AppointmentEntity;
  readonly patient: PatientContactEntity | null;
  readonly speciality: SpecialityEntity | null;
  readonly consultant: ConsultantEntity | null;
  readonly pendingChangeRequestCount: number;
  readonly pendingRescheduleProposalCount: number;
  readonly queueEntry: AppointmentQueueEntryEntity | null;
}

export interface HydratedPendingChangeRequestRow {
  readonly changeRequest: PatientChangeRequestEntity;
  readonly appointment: AppointmentEntity;
  readonly patient: PatientContactEntity | null;
  readonly speciality: SpecialityEntity | null;
  readonly consultant: ConsultantEntity | null;
  readonly activeAllocation: AppointmentAllocationEntity | null;
}

export interface HydratedDailyQueueRow {
  readonly queueEntry: AppointmentQueueEntryEntity;
  readonly appointment: AppointmentEntity;
  readonly patient: PatientContactEntity | null;
  readonly speciality: SpecialityEntity | null;
  readonly consultant: ConsultantEntity | null;
}

export interface ReceptionOperationsRepository {
  listAppointmentsDirectory(params: {
    readonly search?: string;
    readonly status?: AppointmentLifecycleStatus;
    readonly statuses?: ReadonlyArray<AppointmentLifecycleStatus>;
    readonly requestSource?: AppointmentRequestSource;
    readonly specialityId?: string;
    readonly consultantId?: string;
    readonly assignedConsultantIdFilter?: string;
    readonly preferredDate?: string;
    readonly dateFromIst?: string;
    readonly dateToIst?: string;
    readonly session?: ConsultationSessionPreference;
    readonly onlyPendingChangeRequests?: boolean;
    readonly onlyUnassigned?: boolean;
    readonly pagination: AdminPaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<HydratedAdminAppointmentRow>;
    readonly totalCount: number;
  }>;

  findAppointmentDossier(appointmentId: string): Promise<{
    readonly appointment: AppointmentEntity;
    readonly patient: PatientContactEntity;
    readonly speciality: SpecialityEntity | null;
    readonly consultant: ConsultantEntity | null;
    readonly allocations: ReadonlyArray<AppointmentAllocationEntity>;
    readonly statusHistory: ReadonlyArray<AppointmentStatusHistoryEntity>;
    readonly changeRequests: ReadonlyArray<PatientChangeRequestEntity>;
    readonly rescheduleProposals: ReadonlyArray<RescheduleProposalEntity>;
    readonly operationalNotes: ReadonlyArray<AppointmentOperationalNoteEntity>;
    readonly queueEntry: AppointmentQueueEntryEntity | null;
  } | null>;

  listCalendarWindowData(params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly specialityId?: string;
    readonly consultantId?: string;
    readonly assignedConsultantIdFilter?: string;
  }): Promise<{
    readonly consultants: ReadonlyArray<ConsultantEntity>;
    readonly specialities: ReadonlyArray<SpecialityEntity>;
    readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
    readonly exceptions: ReadonlyArray<ScheduleExceptionEntity>;
    readonly closures: ReadonlyArray<HospitalClosureEntity>;
    readonly activeAllocations: ReadonlyArray<AppointmentAllocationEntity>;
    readonly appointments: ReadonlyArray<AppointmentEntity>;
    readonly patients: ReadonlyArray<PatientContactEntity>;
    readonly queueEntries: ReadonlyArray<AppointmentQueueEntryEntity>;
  }>;

  listPendingChangeRequests(params: {
    readonly requestType?: PatientChangeRequestType;
    readonly status?: PatientChangeRequestStatus;
    readonly assignedConsultantIdFilter?: string;
    readonly pagination: AdminPaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<HydratedPendingChangeRequestRow>;
    readonly totalCount: number;
  }>;

  findChangeRequestById(
    changeRequestId: string,
  ): Promise<PatientChangeRequestEntity | null>;

  updateChangeRequestReview(input: {
    readonly changeRequestId: string;
    readonly expectedVersion: number;
    readonly nextStatus: 'APPROVED' | 'DECLINED';
    readonly reviewedByStaffId: string;
    readonly reviewedAt: Date;
  }): Promise<PatientChangeRequestEntity>;

  createRescheduleProposal(input: {
    readonly appointmentId: string;
    readonly proposedConsultantId: string;
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly proposedDate: string;
    readonly proposedSession: 'morning' | 'evening';
    readonly proposedStartAt: Date;
    readonly proposedEndAt: Date;
    readonly proposedByStaffId: string;
    readonly expiresAt: Date;
  }): Promise<RescheduleProposalEntity>;

  supersedePendingProposalsForAppointment(appointmentId: string): Promise<number>;

  withdrawRescheduleProposal(input: {
    readonly proposalId: string;
    readonly expectedVersion: number;
  }): Promise<RescheduleProposalEntity>;

  appendOperationalNote(input: {
    readonly appointmentId: string;
    readonly noteCategory: AppointmentOperationalNoteCategory;
    readonly noteText: string;
    readonly createdByStaffId: string;
    readonly createdAt: Date;
  }): Promise<AppointmentOperationalNoteEntity>;

  updatePatientContactWithOptimisticLock(input: {
    readonly patientId: string;
    readonly expectedVersion: number;
    readonly fullName?: string;
    readonly phoneE164?: string;
    readonly phoneLast4?: string;
    readonly email?: string | null;
    readonly preferredLanguage?: Locale;
    readonly isRepresentedPatient?: boolean;
    readonly representativeName?: string | null;
    readonly representativeRelationship?: string | null;
  }): Promise<PatientContactEntity>;

  findQueueEntryByAppointmentId(
    appointmentId: string,
  ): Promise<AppointmentQueueEntryEntity | null>;

  listDailyQueueWorkspace(params: {
    readonly queueDateIst: string;
    readonly sessionId?: 'morning' | 'evening';
    readonly consultantId?: string;
    readonly assignedConsultantIdFilter?: string;
    readonly queueStatus?: AppointmentQueueStatus;
  }): Promise<{
    readonly queueRows: ReadonlyArray<HydratedDailyQueueRow>;
    readonly awaitingCheckIn: ReadonlyArray<HydratedAdminAppointmentRow>;
  }>;

  checkInToDailyQueue(input: {
    readonly appointmentId: string;
    readonly queueDateIst: string;
    readonly sessionId: 'morning' | 'evening';
    readonly consultantId: string | null;
    readonly scopeKey: string;
    readonly checkedInByStaffId: string;
    readonly checkedInAt: Date;
  }): Promise<AppointmentQueueEntryEntity>;

  updateQueueEntryStatus(input: {
    readonly queueEntryId: string;
    readonly expectedVersion: number;
    readonly nextStatus: AppointmentQueueStatus;
    readonly calledAt?: Date | null;
    readonly completedAt?: Date | null;
  }): Promise<AppointmentQueueEntryEntity>;

  listEnquiriesDirectory(params: {
    readonly status?: EnquiryStatusCode;
    readonly category?: EnquiryCategoryCode;
    readonly assignedStaffId?: string;
    readonly search?: string;
    readonly pagination: AdminPaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<{
      readonly enquiry: EnquiryEntity;
      readonly assignedStaffName: string | null;
    }>;
    readonly totalCount: number;
  }>;

  findEnquiryDossier(enquiryId: string): Promise<{
    readonly enquiry: EnquiryEntity;
    readonly assignedStaffName: string | null;
    readonly statusHistory: ReadonlyArray<EnquiryStatusHistoryEntity>;
    readonly responses: ReadonlyArray<EnquiryResponseEntity>;
  } | null>;

  appendEnquiryResponse(input: {
    readonly enquiryId: string;
    readonly responseChannel: EnquiryResponseChannel;
    readonly responseSummary: string;
    readonly deliveryStatus: EnquiryResponseDeliveryStatus;
    readonly recordedByStaffId: string;
    readonly createdAt: Date;
  }): Promise<EnquiryResponseEntity>;

  listOperationalSpecialities(): Promise<ReadonlyArray<SpecialityEntity>>;

  listOperationalConsultants(): Promise<ReadonlyArray<ConsultantEntity>>;

  listAssignableStaffAccounts(): Promise<
    ReadonlyArray<{
      readonly id: string;
      readonly fullName: string;
      readonly roleCodes: ReadonlyArray<string>;
    }>
  >;

  getAppointmentOperationalReport(params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly generatedAt: Date;
  }): Promise<AppointmentOperationalReportDTO>;
}

export interface ConsultantGovernanceRepository {
  listConsultantsDirectory(params: {
    readonly search?: string;
    readonly specialityId?: string;
    readonly verificationStatus?: VerificationStatus;
    readonly publicationStatus?: PublicationState;
    readonly operationalStatus?: ConsultantOperationalStatus;
    readonly isActive?: boolean;
    readonly assignedConsultantIdFilter?: string;
    readonly sortBy?: 'display_order' | 'name_asc' | 'updated_desc';
    readonly pagination: AdminPaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<AdminConsultantListItemDTO>;
    readonly totalCount: number;
  }>;

  findConsultantDossier(
    consultantId: string,
  ): Promise<AdminConsultantDossierDTO | null>;

  findConsultantVersionBySlug(slug: string): Promise<{
    readonly id: string;
    readonly slug: string;
  } | null>;

  createConsultantProfile(input: {
    readonly slug: string;
    readonly fullName: string;
    readonly approvedTitle: string | null;
    readonly designation: LocalizedText | null;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds: ReadonlyArray<string>;
    readonly qualificationsSummary: string;
    readonly biography: LocalizedText | null;
    readonly verifiedYearsOfExperience: number | null;
    readonly clinicalInterests: ReadonlyArray<LocalizedText>;
    readonly languagesSpoken: ReadonlyArray<Locale>;
    readonly portraitAssetKey: string | null;
    readonly portraitAlt: LocalizedText | null;
    readonly portraitConsentApproved: boolean;
    readonly consultationTypes: ReadonlyArray<ConsultationTypeCode>;
    readonly schedulingMode: ConsultantSchedulingMode;
    readonly generalConsultationSchedule: LocalizedText | null;
    readonly onlineConsultationEligible: boolean;
    readonly appointmentRequestEligible: boolean;
    readonly displayOrder: number;
    readonly sourceReference: string;
    readonly registrationNumber: string | null;
    readonly registrationAuthority: string | null;
    readonly seoTitle: LocalizedText | null;
    readonly seoDescription: LocalizedText | null;
  }): Promise<AdminConsultantDossierDTO>;

  updateConsultantProfileWithOptimisticLock(input: {
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly fullName?: string;
    readonly approvedTitle?: string | null;
    readonly designation?: LocalizedText | null;
    readonly primarySpecialityId?: string;
    readonly qualificationsSummary?: string;
    readonly biography?: LocalizedText | null;
    readonly verifiedYearsOfExperience?: number | null;
    readonly clinicalInterests?: ReadonlyArray<LocalizedText>;
    readonly languagesSpoken?: ReadonlyArray<Locale>;
    readonly portraitAssetKey?: string | null;
    readonly portraitAlt?: LocalizedText | null;
    readonly portraitConsentApproved?: boolean;
    readonly consultationTypes?: ReadonlyArray<ConsultationTypeCode>;
    readonly schedulingMode?: ConsultantSchedulingMode;
    readonly generalConsultationSchedule?: LocalizedText | null;
    readonly onlineConsultationEligible?: boolean;
    readonly appointmentRequestEligible?: boolean;
    readonly displayOrder?: number;
    readonly registrationNumber?: string | null;
    readonly registrationAuthority?: string | null;
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly profileWorkflowStatus?: ConsultantPublicationWorkflowState;
  }): Promise<AdminConsultantDossierDTO>;

  upsertConsultantSpecialityAssignments(input: {
    readonly consultantId: string;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds: ReadonlyArray<string>;
    readonly verificationStatus?: VerificationStatus;
  }): Promise<ReadonlyArray<ConsultantSpecialityAssignmentEntity>>;

  addQualification(input: {
    readonly consultantId: string;
    readonly degreeName: string;
    readonly institution: string | null;
    readonly completionYear: number | null;
    readonly trainingNote: LocalizedText | null;
    readonly displayOrder: number;
  }): Promise<ConsultantQualificationGovernanceEntity>;

  updateQualification(input: {
    readonly qualificationId: string;
    readonly consultantId: string;
    readonly degreeName?: string;
    readonly institution?: string | null;
    readonly completionYear?: number | null;
    readonly trainingNote?: LocalizedText | null;
    readonly displayOrder?: number;
  }): Promise<ConsultantQualificationGovernanceEntity>;

  verifyQualification(input: {
    readonly qualificationId: string;
    readonly consultantId: string;
    readonly verificationStatus: VerificationStatus;
    readonly approvedForPublic: boolean;
    readonly verifiedByStaffId: string;
    readonly verifiedAt: Date;
  }): Promise<ConsultantQualificationGovernanceEntity>;

  reorderQualifications(
    consultantId: string,
    orderedQualificationIds: ReadonlyArray<string>,
  ): Promise<void>;

  deleteQualification(qualificationId: string, consultantId: string): Promise<void>;

  verifyConsultantRegistration(input: {
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly registrationVerificationState: ConsultantRegistrationVerificationState;
    readonly verificationStatus: VerificationStatus;
    readonly registrationNumber: string | null;
    readonly registrationAuthority: string | null;
    readonly verificationSource: string;
    readonly internalVerificationNotes: string | null;
    readonly registrationDisplayApproved: boolean;
    readonly reverificationDueAt: Date | null;
    readonly verifiedByStaffId: string;
    readonly verifiedAt: Date;
  }): Promise<AdminConsultantDossierDTO>;

  transitionConsultantPublicationWorkflow(input: {
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly profileWorkflowStatus: ConsultantPublicationWorkflowState;
    readonly publicationStatus: PublicationState;
    readonly approvedPublicSnapshot?: Readonly<Record<string, unknown>> | null;
    readonly publishedByStaffId?: string | null;
    readonly publishedAt?: Date | null;
  }): Promise<AdminConsultantDossierDTO>;

  transitionConsultantOperationalStatus(input: {
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly operationalStatus: ConsultantOperationalStatus;
    readonly isActive: boolean;
    readonly appointmentRequestEligible: boolean;
  }): Promise<AdminConsultantDossierDTO>;

  submitConsultantProfileChangeRequest(input: {
    readonly consultantId: string;
    readonly submittedByStaffId: string;
    readonly requestedChangesSummary: Readonly<Record<string, unknown>>;
  }): Promise<{ readonly id: string; readonly version: number }>;

  listManagedMediaAssets(category?: string): Promise<ReadonlyArray<ManagedMediaAssetEntity>>;

  registerManagedMediaAsset(input: {
    readonly assetKey: string;
    readonly objectKey: string | null;
    readonly category: string;
    readonly mimeType: string;
    readonly byteSize: number;
    readonly width: number;
    readonly height: number;
    readonly altEn: string;
    readonly altTe: string;
    readonly provenance: string;
    readonly consentApproved: boolean;
    readonly publicationEligible: boolean;
    readonly storageProviderStatus: 'storage_unavailable' | 'approved_registry' | 'uploaded';
    readonly createdByStaffId: string;
  }): Promise<ManagedMediaAssetEntity>;

  listSpecialitiesGovernance(): Promise<ReadonlyArray<AdminSpecialityGovernanceDTO>>;

  findSpecialityGovernanceById(
    specialityId: string,
  ): Promise<AdminSpecialityGovernanceDTO | null>;

  updateSpecialityGovernance(input: {
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly name?: LocalizedText;
    readonly summary?: LocalizedText;
    readonly displayOrder?: number;
    readonly appointmentRequestEligible?: boolean;
    readonly headline?: LocalizedText | null;
    readonly introduction?: ReadonlyArray<LocalizedText>;
    readonly approvedServices?: ReadonlyArray<LocalizedText>;
    readonly faqs?: ReadonlyArray<{
      readonly id: string;
      readonly question: LocalizedText;
      readonly answer: LocalizedText;
    }>;
    readonly heroImageAssetId?: string | null;
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly resetMedicalReview?: boolean;
  }): Promise<AdminSpecialityGovernanceDTO>;

  reviewSpecialityClinicalContent(input: {
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly verificationStatus: VerificationStatus;
    readonly medicalReviewStatus: 'pending_medical_review' | 'reviewed';
    readonly reviewedByStaffId: string;
    readonly reviewedAt: Date;
  }): Promise<AdminSpecialityGovernanceDTO>;

  publishSpecialityGovernance(input: {
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly publicationStatus: PublicationState;
  }): Promise<AdminSpecialityGovernanceDTO>;

  upsertConsultationFee(input: {
    readonly feeId?: string;
    readonly consultantId: string;
    readonly expectedVersion?: number;
    readonly consultationType: ConsultationTypeCode;
    readonly amountMinorUnits: number;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate: string | null;
  }): Promise<ConsultantConsultationFeeEntity>;

  approveConsultationFee(input: {
    readonly feeId: string;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly approvalStatus: ApprovalState;
    readonly approvedForPublic: boolean;
    readonly approvedByStaffId: string;
    readonly approvedAt: Date;
  }): Promise<ConsultantConsultationFeeEntity>;

  listSchedulesByConsultant(
    consultantId: string,
  ): Promise<ReadonlyArray<ConsultantScheduleEntity>>;

  findScheduleRuleById(ruleId: string): Promise<ConsultantScheduleEntity | null>;

  createScheduleRule(input: {
    readonly consultantId: string;
    readonly dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6;
    readonly sessionId: 'morning' | 'evening';
    readonly consultationType: ConsultationTypeCode;
    readonly startTime24: string;
    readonly endTime24: string;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate: string | null;
    readonly slotDurationMinutes: number;
    readonly approvedCapacity: number | null;
    readonly appointmentRequestEligible: boolean;
    readonly approvalStatus: ApprovalState;
    readonly isActive: boolean;
  }): Promise<ConsultantScheduleEntity>;

  updateScheduleRuleWithOptimisticLock(input: {
    readonly ruleId: string;
    readonly expectedVersion: number;
    readonly startTime24?: string;
    readonly endTime24?: string;
    readonly effectiveStartDate?: string;
    readonly effectiveEndDate?: string | null;
    readonly slotDurationMinutes?: number;
    readonly approvedCapacity?: number | null;
    readonly appointmentRequestEligible?: boolean;
    readonly approvalStatus?: ApprovalState;
    readonly isActive?: boolean;
  }): Promise<ConsultantScheduleEntity>;

  listCapacityRules(params: {
    readonly consultantId?: string;
  }): Promise<ReadonlyArray<ConsultationCapacityRuleEntity>>;

  upsertCapacityRule(input: {
    readonly ruleId?: string;
    readonly expectedVersion?: number;
    readonly consultantId: string;
    readonly consultationType: ConsultationTypeCode;
    readonly sessionId: 'morning' | 'evening';
    readonly specificDate: string | null;
    readonly schedulingMode: ConsultantSchedulingMode;
    readonly maxConfirmedAppointments: number;
    readonly slotDurationMinutes: number | null;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate: string | null;
    readonly approvalStatus: ApprovalState;
    readonly isActive: boolean;
    readonly createdByStaffId: string;
  }): Promise<ConsultationCapacityRuleEntity>;

  listLeaveRequests(params: {
    readonly consultantId?: string;
    readonly status?: ConsultantLeaveStatus;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly pagination?: AdminPaginationParams;
  }): Promise<ReadonlyArray<ConsultantLeaveRequestEntity>>;

  findLeaveRequestById(
    leaveId: string,
  ): Promise<ConsultantLeaveRequestEntity | null>;

  createLeaveRequest(input: {
    readonly consultantId: string;
    readonly submittedByStaffId: string;
    readonly leaveStartDate: string;
    readonly leaveEndDate: string;
    readonly isFullDay: boolean;
    readonly startTime24: string | null;
    readonly endTime24: string | null;
    readonly reasonCategory: ConsultantLeaveReasonCategory;
  }): Promise<ConsultantLeaveRequestEntity>;

  updateLeaveRequestDecision(input: {
    readonly leaveId: string;
    readonly expectedVersion: number;
    readonly nextStatus: ConsultantLeaveStatus;
    readonly reviewedByStaffId?: string | null;
    readonly reviewedAt?: Date | null;
    readonly operationalImpactSummary?: ConsultantLeaveRequestEntity['operationalImpactSummary'];
  }): Promise<ConsultantLeaveRequestEntity>;

  listScheduleExceptions(params: {
    readonly consultantId?: string;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
  }): Promise<ReadonlyArray<ScheduleExceptionEntity>>;

  createScheduleException(input: {
    readonly consultantId: string | null;
    readonly exceptionDate: string;
    readonly exceptionType: ScheduleExceptionEntity['exceptionType'];
    readonly sessionScope: 'morning' | 'evening' | 'all';
    readonly overrideStartTime24: string | null;
    readonly overrideEndTime24: string | null;
    readonly replacementCapacity: number | null;
    readonly internalReason: string | null;
    readonly publicNote: LocalizedText | null;
    readonly approvalStatus: ApprovalState;
  }): Promise<ScheduleExceptionEntity>;

  listHospitalClosures(params: {
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
  }): Promise<ReadonlyArray<HospitalClosureEntity>>;

  createHospitalClosure(input: {
    readonly closureDate: string;
    readonly serviceScope: HospitalClosureEntity['serviceScope'];
    readonly specialityId: string | null;
    readonly sessionId: 'morning' | 'evening' | null;
    readonly publicInfo: LocalizedText | null;
    readonly internalReason: string | null;
    readonly approvalStatus: ApprovalState;
  }): Promise<HospitalClosureEntity>;

  updateHospitalClosureStatus(input: {
    readonly closureId: string;
    readonly isActive: boolean;
    readonly approvalStatus: ApprovalState;
  }): Promise<HospitalClosureEntity>;

  listConflictTasks(params: {
    readonly resolutionStatus?: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
    readonly consultantId?: string;
  }): Promise<ReadonlyArray<ScheduleConflictTaskEntity>>;

  createConflictTask(input: {
    readonly conflictType: ScheduleConflictType;
    readonly consultantId: string | null;
    readonly specialityId: string | null;
    readonly conflictDate: string;
    readonly affectedAppointmentIds: ReadonlyArray<string>;
    readonly sourceEntityType: string;
    readonly sourceEntityId: string | null;
  }): Promise<ScheduleConflictTaskEntity>;

  updateConflictTaskResolution(input: {
    readonly conflictId: string;
    readonly expectedVersion: number;
    readonly resolutionStatus: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
    readonly resolvedByStaffId: string | null;
    readonly resolvedAt: Date | null;
  }): Promise<ScheduleConflictTaskEntity>;

  listActiveAllocationsForConsultant(
    consultantId: string,
    dateFromIso?: string,
    dateToIso?: string,
  ): Promise<ReadonlyArray<AppointmentAllocationEntity>>;

  getConsolidatedScheduleCalendar(params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly consultantId?: string;
    readonly specialityId?: string;
    readonly consultationType?: ConsultationTypeCode;
  }): Promise<ConsolidatedScheduleCalendarDTO>;

  listPublishedPublicConsultantDossiers(): Promise<
    ReadonlyArray<AdminConsultantDossierDTO>
  >;

  findPublishedPublicConsultantDossierBySlug(
    slug: string,
  ): Promise<AdminConsultantDossierDTO | null>;
}
