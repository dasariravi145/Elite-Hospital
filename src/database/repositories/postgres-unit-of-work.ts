import 'server-only';
import type { DatabaseClient } from '@/database/client';
import {
  type TransactionIsolationLevel,
  runInTransaction,
} from '@/database/transactions';
import type {
  RepositoryRegistry,
  UnitOfWorkManager,
} from '@/repositories/interfaces';
import {
  DrizzleAppointmentAccessTokenRepository,
  DrizzleAppointmentAllocationRepository,
  DrizzleAppointmentRepository,
  DrizzleAppointmentStatusHistoryRepository,
  DrizzleIdempotencyRepository,
  DrizzlePatientRepository,
} from './appointment-operation-repositories';
import {
  DrizzleAuditEventRepository,
  DrizzleCommunicationPreferenceRepository,
  DrizzleEnquiryRepository,
  DrizzleLegalDocumentVersionRepository,
  DrizzleNotificationOutboxRepository,
  DrizzlePrivacyAcknowledgementRepository,
} from './enquiry-privacy-audit-repositories';
import {
  type DrizzleQueryRunner,
  DrizzleConsultantRepository,
  DrizzleConsultantScheduleRepository,
  DrizzleHospitalClosureRepository,
  DrizzleHospitalSettingsRepository,
  DrizzleScheduleExceptionRepository,
  DrizzleSpecialityRepository,
} from './hospital-content-repositories';
import {
  DrizzlePatientAccessSessionRepository,
  DrizzlePatientChangeRequestRepository,
  DrizzleRescheduleProposalRepository,
  DrizzleVerificationChallengeRepository,
} from './verification-and-change-repositories';
import {
  DrizzleAuthenticationAttemptRepository,
  DrizzlePasswordResetTokenRepository,
  DrizzleRoleRepository,
  DrizzleStaffAccountRepository,
  DrizzleStaffCredentialRepository,
  DrizzleStaffInvitationRepository,
  DrizzleStaffMfaRepository,
  DrizzleStaffSessionRepository,
  DrizzleSystemBootstrapLockRepository,
} from './admin-auth-repositories';
import { DrizzleAdminOperationalQueryRepository } from './admin-dashboard-repositories';
import { DrizzleAssistantRepository } from './assistant-repositories';
import { DrizzleCmsContentRepository } from './cms-content-repositories';
import { DrizzleCommunicationRepository } from './communication-repositories';
import { DrizzleConsultantGovernanceRepository } from './consultant-governance-repositories';
import { DrizzleGovernanceOperationsRepository } from './governance-repositories';
import { DrizzleKnowledgeRepository } from './knowledge-repositories';
import { DrizzleReceptionOperationsRepository } from './reception-operations-repositories';

export function buildDrizzleRepositoryRegistry(
  runner: DrizzleQueryRunner,
): RepositoryRegistry {
  return {
    hospitalSettings: new DrizzleHospitalSettingsRepository(runner),
    specialities: new DrizzleSpecialityRepository(runner),
    consultants: new DrizzleConsultantRepository(runner),
    consultantSchedules: new DrizzleConsultantScheduleRepository(runner),
    scheduleExceptions: new DrizzleScheduleExceptionRepository(runner),
    hospitalClosures: new DrizzleHospitalClosureRepository(runner),
    legalVersions: new DrizzleLegalDocumentVersionRepository(runner),
    patients: new DrizzlePatientRepository(runner),
    privacyAcknowledgements: new DrizzlePrivacyAcknowledgementRepository(runner),
    communicationPreferences: new DrizzleCommunicationPreferenceRepository(runner),
    appointments: new DrizzleAppointmentRepository(runner),
    statusHistory: new DrizzleAppointmentStatusHistoryRepository(runner),
    allocations: new DrizzleAppointmentAllocationRepository(runner),
    accessTokens: new DrizzleAppointmentAccessTokenRepository(runner),
    idempotency: new DrizzleIdempotencyRepository(runner),
    enquiries: new DrizzleEnquiryRepository(runner),
    outbox: new DrizzleNotificationOutboxRepository(runner),
    auditEvents: new DrizzleAuditEventRepository(runner),
    verificationChallenges: new DrizzleVerificationChallengeRepository(runner),
    patientAccessSessions: new DrizzlePatientAccessSessionRepository(runner),
    changeRequests: new DrizzlePatientChangeRequestRepository(runner),
    rescheduleProposals: new DrizzleRescheduleProposalRepository(runner),
    staffAccounts: new DrizzleStaffAccountRepository(runner),
    staffCredentials: new DrizzleStaffCredentialRepository(runner),
    roles: new DrizzleRoleRepository(runner),
    staffSessions: new DrizzleStaffSessionRepository(runner),
    staffInvitations: new DrizzleStaffInvitationRepository(runner),
    passwordResetTokens: new DrizzlePasswordResetTokenRepository(runner),
    staffMfa: new DrizzleStaffMfaRepository(runner),
    authenticationAttempts: new DrizzleAuthenticationAttemptRepository(runner),
    systemBootstrapLocks: new DrizzleSystemBootstrapLockRepository(runner),
    adminQueries: new DrizzleAdminOperationalQueryRepository(runner),
    receptionOps: new DrizzleReceptionOperationsRepository(runner),
    consultantGovernance: new DrizzleConsultantGovernanceRepository(runner),
    cmsContent: new DrizzleCmsContentRepository(runner),
    knowledge: new DrizzleKnowledgeRepository(runner),
    assistant: new DrizzleAssistantRepository(runner),
    communications: new DrizzleCommunicationRepository(runner),
    governance: new DrizzleGovernanceOperationsRepository(runner),
  };
}

export class PostgresUnitOfWorkManager implements UnitOfWorkManager {
  constructor(private readonly db: DatabaseClient) {}

  getReadRepositories(): RepositoryRegistry {
    return buildDrizzleRepositoryRegistry(this.db as unknown as DrizzleQueryRunner);
  }

  async inTransaction<T>(
    options: {
      readonly correlationId: string;
      readonly isolationLevel?: TransactionIsolationLevel;
      readonly isIdempotent?: boolean;
    },
    work: (repos: RepositoryRegistry) => Promise<T>,
  ): Promise<T> {
    return runInTransaction(this.db, options, async (tx) => {
      const scopedRepos = buildDrizzleRepositoryRegistry(
        tx as unknown as DrizzleQueryRunner,
      );
      return work(scopedRepos);
    });
  }
}
