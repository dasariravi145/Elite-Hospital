import type {
  AppointmentRequestSource,
  ApprovalState,
  ConsultantScheduleEntity,
  ConsultationTypeCode,
  HospitalClosureEntity,
  PublicationState,
  ScheduleExceptionEntity,
} from '@/domain/appointments/types';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export const CONSULTANT_OPERATIONAL_STATUSES = [
  'ACTIVE',
  'TEMPORARILY_UNAVAILABLE',
  'INACTIVE',
  'ARCHIVED',
] as const;

export type ConsultantOperationalStatus =
  (typeof CONSULTANT_OPERATIONAL_STATUSES)[number];

export const CONSULTANT_REGISTRATION_VERIFICATION_STATES = [
  'UNVERIFIED',
  'PENDING_REVIEW',
  'VERIFIED',
  'REJECTED',
  'REVERIFICATION_REQUIRED',
] as const;

export type ConsultantRegistrationVerificationState =
  (typeof CONSULTANT_REGISTRATION_VERIFICATION_STATES)[number];

export const CONSULTANT_PUBLICATION_WORKFLOW_STATES = [
  'DRAFT',
  'PENDING_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'UNPUBLISHED',
  'ARCHIVED',
] as const;

export type ConsultantPublicationWorkflowState =
  (typeof CONSULTANT_PUBLICATION_WORKFLOW_STATES)[number];

export const CONSULTANT_SCHEDULING_MODES = [
  'session_based',
  'exact_slot',
] as const;

export type ConsultantSchedulingMode =
  (typeof CONSULTANT_SCHEDULING_MODES)[number];

export const CONSULTANT_LEAVE_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'DECLINED',
  'WITHDRAWN',
  'CANCELLED',
] as const;

export type ConsultantLeaveStatus =
  (typeof CONSULTANT_LEAVE_STATUSES)[number];

export const CONSULTANT_LEAVE_REASON_CATEGORIES = [
  'planned_leave',
  'conference_cme',
  'administrative_duty',
  'emergency_personal',
  'other_non_clinical',
] as const;

export type ConsultantLeaveReasonCategory =
  (typeof CONSULTANT_LEAVE_REASON_CATEGORIES)[number];

export const SCHEDULE_CONFLICT_TYPES = [
  'LEAVE_AFFECTING_APPOINTMENTS',
  'SCHEDULE_CHANGE_AFFECTING_ALLOCATIONS',
  'CAPACITY_REDUCTION_BELOW_ALLOCATIONS',
  'OVERLAPPING_SCHEDULES',
  'CONFLICTING_EXCEPTIONS',
  'CONSULTANT_DEACTIVATION_WITH_BOOKINGS',
  'SPECIALITY_CHANGE_WITH_PENDING_REQUESTS',
] as const;

export type ScheduleConflictType = (typeof SCHEDULE_CONFLICT_TYPES)[number];

export interface ConsultantQualificationGovernanceEntity {
  readonly id: string;
  readonly consultantId: string;
  readonly degreeName: string;
  readonly institution: string | null;
  readonly completionYear: number | null;
  readonly trainingNote: LocalizedText | null;
  readonly approvedForPublic: boolean;
  readonly verificationStatus: VerificationStatus;
  readonly displayOrder: number;
  readonly verifiedByStaffId: string | null;
  readonly verifiedAt: Date | null;
  readonly createdAt: Date;
}

export interface ConsultantSpecialityAssignmentEntity {
  readonly id: string;
  readonly consultantId: string;
  readonly specialityId: string;
  readonly specialitySlug: SpecialitySlug;
  readonly specialityName: LocalizedText;
  readonly isPrimary: boolean;
  readonly relationshipStatus: 'ACTIVE' | 'INACTIVE';
  readonly verificationStatus: VerificationStatus;
  readonly effectiveStartDate: string | null;
  readonly effectiveEndDate: string | null;
}

export interface ConsultantConsultationFeeEntity {
  readonly id: string;
  readonly consultantId: string;
  readonly consultationType: ConsultationTypeCode;
  readonly amountMinorUnits: number;
  readonly currency: 'INR';
  readonly effectiveStartDate: string;
  readonly effectiveEndDate: string | null;
  readonly approvalStatus: ApprovalState;
  readonly approvedForPublic: boolean;
  readonly approvedByStaffId: string | null;
  readonly approvedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface ConsultantLeaveRequestEntity {
  readonly id: string;
  readonly consultantId: string;
  readonly consultantName: string;
  readonly submittedByStaffId: string | null;
  readonly leaveStartDate: string;
  readonly leaveEndDate: string;
  readonly isFullDay: boolean;
  readonly startTime24: string | null;
  readonly endTime24: string | null;
  readonly reasonCategory: ConsultantLeaveReasonCategory;
  readonly status: ConsultantLeaveStatus;
  readonly reviewedByStaffId: string | null;
  readonly reviewedAt: Date | null;
  readonly operationalImpactSummary: {
    readonly overlappingLeaveCount: number;
    readonly affectedScheduleCount: number;
    readonly affectedConfirmedAppointmentCount: number;
    readonly affectedPendingProposalCount: number;
  } | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface ConsultationCapacityRuleEntity {
  readonly id: string;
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
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface ScheduleConflictTaskEntity {
  readonly id: string;
  readonly conflictType: ScheduleConflictType;
  readonly consultantId: string | null;
  readonly consultantName: string | null;
  readonly specialityId: string | null;
  readonly conflictDate: string;
  readonly affectedAppointmentCount: number;
  readonly affectedAppointmentIds: ReadonlyArray<string>;
  readonly sourceEntityType: string;
  readonly sourceEntityId: string | null;
  readonly resolutionStatus: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
  readonly resolvedByStaffId: string | null;
  readonly resolvedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface ManagedMediaAssetEntity {
  readonly id: string;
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
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface AdminConsultantListItemDTO {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly fullName: string;
  readonly approvedTitle: string | null;
  readonly designation: LocalizedText | null;
  readonly primarySpecialityId: string;
  readonly primarySpecialityName: LocalizedText | null;
  readonly additionalSpecialities: ReadonlyArray<{
    readonly id: string;
    readonly name: LocalizedText;
  }>;
  readonly portraitAssetKey: string | null;
  readonly portraitConsentApproved: boolean;
  readonly registrationVerificationState: ConsultantRegistrationVerificationState;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: PublicationState;
  readonly profileWorkflowStatus: ConsultantPublicationWorkflowState;
  readonly operationalStatus: ConsultantOperationalStatus;
  readonly isActive: boolean;
  readonly appointmentRequestEligible: boolean;
  readonly updatedAtIso: string;
  readonly version: number;
}

export interface AdminConsultantDossierDTO extends AdminConsultantListItemDTO {
  readonly qualificationsSummary: string;
  readonly qualifications: ReadonlyArray<ConsultantQualificationGovernanceEntity>;
  readonly specialityAssignments: ReadonlyArray<ConsultantSpecialityAssignmentEntity>;
  readonly biography: LocalizedText | null;
  readonly verifiedYearsOfExperience: number | null;
  readonly clinicalInterests: ReadonlyArray<LocalizedText>;
  readonly languagesSpoken: ReadonlyArray<Locale>;
  readonly consultationTypes: ReadonlyArray<ConsultationTypeCode>;
  readonly schedulingMode: ConsultantSchedulingMode;
  readonly onlineConsultationEligible: boolean;
  readonly generalConsultationSchedule: LocalizedText | null;
  readonly portraitAlt: LocalizedText | null;
  readonly seo: {
    readonly title: LocalizedText | null;
    readonly description: LocalizedText | null;
  };
  readonly registrationPrivate: {
    readonly registrationNumber: string | null;
    readonly registrationAuthority: string | null;
    readonly verificationSource: string | null;
    readonly registrationDisplayApproved: boolean;
    readonly reverificationDueAtIso: string | null;
    readonly verifiedByStaffId: string | null;
    readonly verifiedAtIso: string | null;
    readonly internalVerificationNotes: string | null;
  };
  readonly fees: ReadonlyArray<ConsultantConsultationFeeEntity>;
  readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly exceptions: ReadonlyArray<ScheduleExceptionEntity>;
  readonly leaveRequests: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly capacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
  readonly profileChangeRequests: ReadonlyArray<{
    readonly id: string;
    readonly summary: Readonly<Record<string, unknown>>;
    readonly status: 'PENDING' | 'APPROVED' | 'DECLINED';
    readonly createdAtIso: string;
    readonly version: number;
  }>;
  readonly hasPublishedSnapshot: boolean;
  readonly approvedPublicSnapshotDto: ConsultantPublicDTO | null;
  readonly publicPreviewDto: ConsultantPublicDTO;
}

export interface AdminSpecialityGovernanceDTO {
  readonly id: string;
  readonly slug: SpecialitySlug;
  readonly name: LocalizedText;
  readonly summary: LocalizedText;
  readonly displayOrder: number;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: PublicationState;
  readonly appointmentRequestEligible: boolean;
  readonly isActive: boolean;
  readonly headline: LocalizedText | null;
  readonly introduction: ReadonlyArray<LocalizedText>;
  readonly approvedServices: ReadonlyArray<LocalizedText>;
  readonly faqs: ReadonlyArray<{
    readonly id: string;
    readonly question: LocalizedText;
    readonly answer: LocalizedText;
  }>;
  readonly heroImageAssetId: string | null;
  readonly seo: {
    readonly title: LocalizedText | null;
    readonly description: LocalizedText | null;
  };
  readonly medicalReviewStatus: 'pending_medical_review' | 'reviewed';
  readonly reviewedByStaffId: string | null;
  readonly lastReviewedAtIso: string | null;
  readonly assignedConsultantCount: number;
  readonly assignedConsultants: ReadonlyArray<{
    readonly consultantId: string;
    readonly displayName: string;
    readonly isPrimary: boolean;
    readonly verificationStatus: VerificationStatus;
    readonly publicationStatus: PublicationState;
  }>;
  readonly version: number;
}

export interface ConsolidatedScheduleCalendarDTO {
  readonly viewMode: 'day' | 'week' | 'month';
  readonly dateFromIso: string;
  readonly dateToIso: string;
  readonly dates: ReadonlyArray<string>;
  readonly consultants: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly primarySpecialityId: string;
    readonly operationalStatus: ConsultantOperationalStatus;
  }>;
  readonly specialities: ReadonlyArray<{
    readonly id: string;
    readonly name: LocalizedText;
  }>;
  readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly leaveRequests: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly exceptions: ReadonlyArray<ScheduleExceptionEntity>;
  readonly closures: ReadonlyArray<HospitalClosureEntity>;
  readonly capacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
  readonly activeAllocationsCountByKey: Readonly<Record<string, number>>;
}

export interface OutboxKnowledgePublicationPayload {
  readonly resourceType: 'consultant' | 'speciality' | 'opd_schedule';
  readonly resourceId: string;
  readonly slug?: string;
  readonly action: string;
  readonly approvedPublicSummary: Readonly<Record<string, unknown>>;
  readonly publishedAtIso: string;
}

export type AppointmentSourceCompatibility = AppointmentRequestSource;
