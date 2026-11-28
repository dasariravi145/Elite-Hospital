import 'server-only';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import {
  appointmentScheduleAllocations,
  consultantConsultationFees,
  consultantLeaveRequests,
  consultantProfileChangeRequests,
  consultantQualifications,
  consultants,
  consultantScheduleExceptions,
  consultantSchedules,
  consultantSpecialities,
  consultationCapacityRules,
  hospitalClosures,
  managedMediaAssets,
  scheduleConflictTasks,
  specialities,
  specialityGovernanceProfiles,
} from '@/database/schema';
import type { DrizzleQueryRunner } from './hospital-content-repositories';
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
  ApprovalState,
  ConsultantScheduleEntity,
  ConsultationTypeCode,
  HospitalClosureEntity,
  PublicationState,
  ScheduleExceptionEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { addCalendarDaysIso } from '@/lib/date-time/hospital-time';
import type {
  AdminPaginationParams,
  ConsultantGovernanceRepository,
} from '@/repositories/admin-interfaces';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

function clampLimit(limit: number, max = 50): number {
  return Math.max(1, Math.min(Math.trunc(limit), max));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

function mapDisplayName(
  approvedTitle: string | null,
  fullName: string,
): string {
  return approvedTitle ? `${approvedTitle} ${fullName}`.trim() : fullName;
}

function mapExceptionKindFromType(
  t: ScheduleExceptionEntity['exceptionType'],
): string {
  if (t === 'leave') return 'consultant_leave';
  if (t === 'temporary_closure') return 'hospital_holiday';
  if (t === 'unavailable') return 'temporarily_unavailable';
  return 'temporary_change';
}

export class DrizzleConsultantGovernanceRepository
  implements ConsultantGovernanceRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapQualificationRow(
    row: typeof consultantQualifications.$inferSelect,
  ): ConsultantQualificationGovernanceEntity {
    return {
      id: row.id,
      consultantId: row.consultantId,
      degreeName: row.degreeName,
      institution: row.institution,
      completionYear: row.completionYear,
      trainingNote:
        row.trainingNoteEn && row.trainingNoteTe
          ? { en: row.trainingNoteEn, te: row.trainingNoteTe }
          : null,
      approvedForPublic: row.approvedForPublic,
      verificationStatus: row.verificationStatus,
      displayOrder: row.displayOrder,
      verifiedByStaffId: row.verifiedByStaffId ?? null,
      verifiedAt: row.verifiedAt ?? null,
      createdAt: row.createdAt,
    };
  }

  private mapFeeRow(
    row: typeof consultantConsultationFees.$inferSelect,
  ): ConsultantConsultationFeeEntity {
    return {
      id: row.id,
      consultantId: row.consultantId,
      consultationType: row.consultationType,
      amountMinorUnits: row.amountMinorUnits,
      currency: 'INR',
      effectiveStartDate: row.effectiveStartDate,
      effectiveEndDate: row.effectiveEndDate,
      approvalStatus: row.approvalStatus,
      approvedForPublic: row.approvedForPublic,
      approvedByStaffId: row.approvedByStaffId,
      approvedAt: row.approvedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapScheduleRow(
    row: typeof consultantSchedules.$inferSelect,
  ): ConsultantScheduleEntity {
    return {
      id: row.id,
      consultantId: row.consultantId,
      dayOfWeek: row.dayOfWeek as ConsultantScheduleEntity['dayOfWeek'],
      sessionId: row.sessionId,
      consultationType: row.consultationType,
      startTime24: row.startTime,
      endTime24: row.endTime,
      effectiveStartDate: row.effectiveStartDate,
      effectiveEndDate: row.effectiveEndDate,
      slotDurationMinutes: row.slotDurationMinutes,
      approvedCapacity: row.approvedCapacity,
      appointmentRequestEligible: row.appointmentRequestEligible,
      approvalStatus: row.approvalStatus,
      isActive: row.isActive,
      version: row.version,
    };
  }

  private mapCapacityRow(
    row: typeof consultationCapacityRules.$inferSelect,
  ): ConsultationCapacityRuleEntity {
    return {
      id: row.id,
      consultantId: row.consultantId,
      consultationType: row.consultationType,
      sessionId: row.sessionId,
      specificDate: row.specificDate,
      schedulingMode: row.schedulingMode,
      maxConfirmedAppointments: row.maxConfirmedAppointments,
      slotDurationMinutes: row.slotDurationMinutes,
      effectiveStartDate: row.effectiveStartDate,
      effectiveEndDate: row.effectiveEndDate,
      approvalStatus: row.approvalStatus,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapExceptionRow(
    row: typeof consultantScheduleExceptions.$inferSelect,
  ): ScheduleExceptionEntity {
    return {
      id: row.id,
      consultantId: row.consultantId,
      exceptionDate: row.exceptionDate,
      exceptionType: row.exceptionType,
      sessionScope:
        row.sessionScope === 'morning' || row.sessionScope === 'evening'
          ? row.sessionScope
          : 'all',
      overrideStartTime24: row.overrideStartTime,
      overrideEndTime24: row.overrideEndTime,
      replacementCapacity: row.replacementCapacity,
      internalReason: row.internalReason,
      publicNote:
        row.reasonSummaryEn && row.reasonSummaryTe
          ? { en: row.reasonSummaryEn, te: row.reasonSummaryTe }
          : null,
      approvalStatus: row.approvalStatus,
      isActive: row.isActive,
    };
  }

  private mapLeaveRow(
    row: typeof consultantLeaveRequests.$inferSelect,
    consultantName: string,
  ): ConsultantLeaveRequestEntity {
    return {
      id: row.id,
      consultantId: row.consultantId,
      consultantName,
      submittedByStaffId: row.submittedByStaffId,
      leaveStartDate: row.leaveStartDate,
      leaveEndDate: row.leaveEndDate,
      isFullDay: row.isFullDay,
      startTime24: row.startTime,
      endTime24: row.endTime,
      reasonCategory: row.reasonCategory,
      status: row.status,
      reviewedByStaffId: row.reviewedByStaffId,
      reviewedAt: row.reviewedAt,
      operationalImpactSummary: row.operationalImpactSnapshot ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapConflictRow(
    row: typeof scheduleConflictTasks.$inferSelect,
    consultantName: string | null,
  ): ScheduleConflictTaskEntity {
    return {
      id: row.id,
      conflictType: row.conflictType,
      consultantId: row.consultantId,
      consultantName,
      specialityId: row.specialityId,
      conflictDate: row.conflictDate,
      affectedAppointmentCount: row.affectedAppointmentCount,
      affectedAppointmentIds: row.affectedAppointmentIds,
      sourceEntityType: row.sourceEntityType,
      sourceEntityId: row.sourceEntityId,
      resolutionStatus: row.resolutionStatus,
      resolvedByStaffId: row.resolvedByStaffId,
      resolvedAt: row.resolvedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapMediaRow(
    row: typeof managedMediaAssets.$inferSelect,
  ): ManagedMediaAssetEntity {
    return {
      id: row.id,
      assetKey: row.assetKey,
      objectKey: row.objectKey,
      category: row.category,
      mimeType: row.mimeType,
      byteSize: row.byteSize,
      width: row.width,
      height: row.height,
      altEn: row.altEn,
      altTe: row.altTe,
      provenance: row.provenance,
      consentApproved: row.consentApproved,
      publicationEligible: row.publicationEligible,
      storageProviderStatus:
        (row.storageProviderStatus as ManagedMediaAssetEntity['storageProviderStatus']) ??
        'storage_unavailable',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private buildPublicPreviewDto(params: {
    readonly row: typeof consultants.$inferSelect;
    readonly primarySpecSlug: SpecialitySlug;
    readonly additionalSpecSlugs: ReadonlyArray<SpecialitySlug>;
    readonly qualifications: ReadonlyArray<ConsultantQualificationGovernanceEntity>;
    readonly fees: ReadonlyArray<ConsultantConsultationFeeEntity>;
  }): ConsultantPublicDTO {
    const { row } = params;
    const approvedQualifications = params.qualifications
      .filter((q) => q.approvedForPublic && q.verificationStatus === 'verified')
      .map((q) => ({
        degreeName: q.degreeName,
        institution: q.institution ?? undefined,
        completionYear: q.completionYear ?? undefined,
        trainingNote: q.trainingNote ?? undefined,
      }));

    const approvedFees = params.fees
      .filter((f) => f.approvedForPublic && f.approvalStatus === 'approved')
      .map((f) => ({
        amountMinorUnits: f.amountMinorUnits,
        currency: 'INR' as const,
        consultationType: f.consultationType,
        effectiveDate: f.effectiveStartDate,
      }));

    return {
      id: row.id,
      slug: row.slug,
      displayName: mapDisplayName(row.approvedTitle, row.fullName),
      fullName: row.fullName,
      approvedTitle: row.approvedTitle ?? undefined,
      designation:
        row.designationEn && row.designationTe
          ? { en: row.designationEn, te: row.designationTe }
          : undefined,
      primarySpecialitySlug: params.primarySpecSlug,
      additionalSpecialitySlugs: [...params.additionalSpecSlugs],
      qualifications: approvedQualifications,
      qualificationsSummary: row.qualifications,
      registration:
        row.registrationDisplayApproved &&
        row.registrationVerificationState === 'VERIFIED' &&
        row.registrationNumber &&
        row.registrationAuthority
          ? {
              registrationNumber: row.registrationNumber,
              registrationAuthority: row.registrationAuthority,
              lastVerifiedAt: row.lastVerifiedAt?.toISOString() ?? null,
            }
          : undefined,
      biography:
        row.biographyEn && row.biographyTe
          ? { en: row.biographyEn, te: row.biographyTe }
          : undefined,
      clinicalInterests: (row.clinicalInterestsJson ?? []) as LocalizedText[],
      verifiedYearsOfExperience: row.verifiedYearsOfExperience ?? undefined,
      languagesSpoken: (row.languagesSpoken ?? ['en']) as Array<'en' | 'te'>,
      portraitAssetId:
        row.portraitConsentApproved && row.portraitAssetKey
          ? row.portraitAssetKey
          : undefined,
      consultationTypes: [...row.consultationTypes],
      approvedFees,
      generalConsultationSchedule:
        row.generalConsultationScheduleEn && row.generalConsultationScheduleTe
          ? {
              en: row.generalConsultationScheduleEn,
              te: row.generalConsultationScheduleTe,
            }
          : undefined,
      availabilityStatus:
        row.operationalStatus === 'TEMPORARILY_UNAVAILABLE'
          ? 'temporarily_unavailable'
          : row.appointmentRequestEligible
            ? 'requires_confirmation'
            : 'schedule_unavailable',
      appointmentRequestEligible: row.appointmentRequestEligible,
      onlineConsultationEligible: row.onlineConsultationEligible,
      displayOrder: row.displayOrder,
      isVerified: true,
      lastVerifiedAt: row.lastVerifiedAt?.toISOString() ?? null,
    };
  }

  async listConsultantsDirectory(params: {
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
  }> {
    const conditions = [];
    if (params.assignedConsultantIdFilter) {
      conditions.push(eq(consultants.id, params.assignedConsultantIdFilter));
    }
    if (params.verificationStatus) {
      conditions.push(
        eq(consultants.verificationStatus, params.verificationStatus),
      );
    }
    if (params.publicationStatus) {
      conditions.push(eq(consultants.publicationStatus, params.publicationStatus));
    }
    if (params.operationalStatus) {
      conditions.push(eq(consultants.operationalStatus, params.operationalStatus));
    }
    if (params.isActive !== undefined) {
      conditions.push(eq(consultants.isActive, params.isActive));
    }
    if (params.specialityId) {
      const linked = await this.db
        .select({ consultantId: consultantSpecialities.consultantId })
        .from(consultantSpecialities)
        .where(eq(consultantSpecialities.specialityId, params.specialityId));
      const linkedIds = Array.from(new Set(linked.map((l) => l.consultantId)));
      conditions.push(
        linkedIds.length > 0
          ? or(
              eq(consultants.specialityId, params.specialityId),
              inArray(consultants.id, linkedIds),
            )
          : eq(consultants.specialityId, params.specialityId),
      );
    }
    if (params.search?.trim()) {
      const term = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(consultants.fullName, term),
          ilike(consultants.slug, term),
          ilike(consultants.qualifications, term),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = clampLimit(params.pagination.limit);
    const offset = clampOffset(params.pagination.offset);

    const orderExpr =
      params.sortBy === 'name_asc'
        ? asc(consultants.fullName)
        : params.sortBy === 'updated_desc'
          ? desc(consultants.updatedAt)
          : asc(consultants.displayOrder);

    const [countRows, rows, specRows] = await Promise.all([
      whereClause
        ? this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(consultants)
            .where(whereClause)
        : this.db.select({ count: sql<number>`count(*)::int` }).from(consultants),
      whereClause
        ? this.db
            .select()
            .from(consultants)
            .where(whereClause)
            .orderBy(orderExpr, asc(consultants.fullName))
            .limit(limit)
            .offset(offset)
        : this.db
            .select()
            .from(consultants)
            .orderBy(orderExpr, asc(consultants.fullName))
            .limit(limit)
            .offset(offset),
      this.db.select().from(specialities),
    ]);

    const specMap = new Map(specRows.map((s) => [s.id, s]));
    const consultantIds = rows.map((r) => r.id);
    const extraLinks =
      consultantIds.length > 0
        ? await this.db
            .select()
            .from(consultantSpecialities)
            .where(inArray(consultantSpecialities.consultantId, consultantIds))
        : [];

    const items: AdminConsultantListItemDTO[] = rows.map((r) => {
      const primarySpec = specMap.get(r.specialityId);
      const additional = extraLinks
        .filter(
          (l) =>
            l.consultantId === r.id &&
            l.specialityId !== r.specialityId &&
            l.relationshipStatus === 'ACTIVE',
        )
        .map((l) => specMap.get(l.specialityId))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .map((s) => ({ id: s.id, name: { en: s.nameEn, te: s.nameTe } }));

      return {
        id: r.id,
        slug: r.slug,
        displayName: mapDisplayName(r.approvedTitle, r.fullName),
        fullName: r.fullName,
        approvedTitle: r.approvedTitle,
        designation:
          r.designationEn && r.designationTe
            ? { en: r.designationEn, te: r.designationTe }
            : null,
        primarySpecialityId: r.specialityId,
        primarySpecialityName: primarySpec
          ? { en: primarySpec.nameEn, te: primarySpec.nameTe }
          : null,
        additionalSpecialities: additional,
        portraitAssetKey: r.portraitAssetKey,
        portraitConsentApproved: r.portraitConsentApproved,
        registrationVerificationState: r.registrationVerificationState,
        verificationStatus: r.verificationStatus,
        publicationStatus: r.publicationStatus,
        profileWorkflowStatus: r.profileWorkflowStatus,
        operationalStatus: r.operationalStatus,
        isActive: r.isActive,
        appointmentRequestEligible: r.appointmentRequestEligible,
        updatedAtIso: r.updatedAt.toISOString(),
        version: r.version,
      };
    });

    return { items, totalCount: countRows[0]?.count ?? 0 };
  }

  async findConsultantDossier(
    consultantId: string,
  ): Promise<AdminConsultantDossierDTO | null> {
    const rows = await this.db
      .select()
      .from(consultants)
      .where(eq(consultants.id, consultantId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    const [
      specRows,
      assignRows,
      qualRows,
      feeRows,
      schedRows,
      excRows,
      leaveRows,
      capRows,
      reqRows,
    ] = await Promise.all([
      this.db.select().from(specialities),
      this.db
        .select()
        .from(consultantSpecialities)
        .where(eq(consultantSpecialities.consultantId, consultantId)),
      this.db
        .select()
        .from(consultantQualifications)
        .where(eq(consultantQualifications.consultantId, consultantId))
        .orderBy(asc(consultantQualifications.displayOrder)),
      this.db
        .select()
        .from(consultantConsultationFees)
        .where(eq(consultantConsultationFees.consultantId, consultantId))
        .orderBy(desc(consultantConsultationFees.effectiveStartDate)),
      this.db
        .select()
        .from(consultantSchedules)
        .where(eq(consultantSchedules.consultantId, consultantId))
        .orderBy(asc(consultantSchedules.dayOfWeek), asc(consultantSchedules.startTime)),
      this.db
        .select()
        .from(consultantScheduleExceptions)
        .where(eq(consultantScheduleExceptions.consultantId, consultantId))
        .orderBy(desc(consultantScheduleExceptions.exceptionDate)),
      this.db
        .select()
        .from(consultantLeaveRequests)
        .where(eq(consultantLeaveRequests.consultantId, consultantId))
        .orderBy(desc(consultantLeaveRequests.leaveStartDate)),
      this.db
        .select()
        .from(consultationCapacityRules)
        .where(eq(consultationCapacityRules.consultantId, consultantId))
        .orderBy(desc(consultationCapacityRules.createdAt)),
      this.db
        .select()
        .from(consultantProfileChangeRequests)
        .where(eq(consultantProfileChangeRequests.consultantId, consultantId))
        .orderBy(desc(consultantProfileChangeRequests.createdAt)),
    ]);

    const specMap = new Map(specRows.map((s) => [s.id, s]));
    const primarySpec = specMap.get(row.specialityId);
    const displayName = mapDisplayName(row.approvedTitle, row.fullName);

    const assignments: ConsultantSpecialityAssignmentEntity[] = assignRows
      .map((a) => {
        const sp = specMap.get(a.specialityId);
        if (!sp) return null;
        return {
          id: a.id,
          consultantId: a.consultantId,
          specialityId: a.specialityId,
          specialitySlug: sp.slug as SpecialitySlug,
          specialityName: { en: sp.nameEn, te: sp.nameTe },
          isPrimary: a.isPrimary || a.specialityId === row.specialityId,
          relationshipStatus:
            a.relationshipStatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
          verificationStatus: a.verificationStatus,
          effectiveStartDate: a.effectiveStartDate,
          effectiveEndDate: a.effectiveEndDate,
        };
      })
      .filter((v): v is ConsultantSpecialityAssignmentEntity => v !== null);

    const additionalSpecs = assignments
      .filter((a) => !a.isPrimary && a.relationshipStatus === 'ACTIVE')
      .map((a) => ({ id: a.specialityId, name: a.specialityName }));

    const qualifications = qualRows.map((q) => this.mapQualificationRow(q));
    const fees = feeRows.map((f) => this.mapFeeRow(f));

    return {
      id: row.id,
      slug: row.slug,
      displayName,
      fullName: row.fullName,
      approvedTitle: row.approvedTitle,
      designation:
        row.designationEn && row.designationTe
          ? { en: row.designationEn, te: row.designationTe }
          : null,
      primarySpecialityId: row.specialityId,
      primarySpecialityName: primarySpec
        ? { en: primarySpec.nameEn, te: primarySpec.nameTe }
        : null,
      additionalSpecialities: additionalSpecs,
      portraitAssetKey: row.portraitAssetKey,
      portraitConsentApproved: row.portraitConsentApproved,
      registrationVerificationState: row.registrationVerificationState,
      verificationStatus: row.verificationStatus,
      publicationStatus: row.publicationStatus,
      profileWorkflowStatus: row.profileWorkflowStatus,
      operationalStatus: row.operationalStatus,
      isActive: row.isActive,
      appointmentRequestEligible: row.appointmentRequestEligible,
      updatedAtIso: row.updatedAt.toISOString(),
      version: row.version,
      qualificationsSummary: row.qualifications,
      qualifications,
      specialityAssignments: assignments,
      biography:
        row.biographyEn && row.biographyTe
          ? { en: row.biographyEn, te: row.biographyTe }
          : null,
      verifiedYearsOfExperience: row.verifiedYearsOfExperience,
      clinicalInterests: (row.clinicalInterestsJson ?? []) as LocalizedText[],
      languagesSpoken: (row.languagesSpoken ?? ['en']) as Locale[],
      consultationTypes: row.consultationTypes,
      schedulingMode: row.schedulingMode,
      onlineConsultationEligible: row.onlineConsultationEligible,
      generalConsultationSchedule:
        row.generalConsultationScheduleEn && row.generalConsultationScheduleTe
          ? {
              en: row.generalConsultationScheduleEn,
              te: row.generalConsultationScheduleTe,
            }
          : null,
      portraitAlt:
        row.portraitAltEn && row.portraitAltTe
          ? { en: row.portraitAltEn, te: row.portraitAltTe }
          : null,
      seo: {
        title:
          row.seoTitleEn && row.seoTitleTe
            ? { en: row.seoTitleEn, te: row.seoTitleTe }
            : null,
        description:
          row.seoDescriptionEn && row.seoDescriptionTe
            ? { en: row.seoDescriptionEn, te: row.seoDescriptionTe }
            : null,
      },
      registrationPrivate: {
        registrationNumber: row.registrationNumber,
        registrationAuthority: row.registrationAuthority,
        verificationSource: row.registrationVerificationSource,
        registrationDisplayApproved: row.registrationDisplayApproved,
        reverificationDueAtIso:
          row.registrationReverificationDueAt?.toISOString() ?? null,
        verifiedByStaffId: row.registrationVerifiedByStaffId,
        verifiedAtIso: row.lastVerifiedAt?.toISOString() ?? null,
        internalVerificationNotes: row.registrationInternalNotes,
      },
      fees,
      schedules: schedRows.map((s) => this.mapScheduleRow(s)),
      exceptions: excRows.map((e) => this.mapExceptionRow(e)),
      leaveRequests: leaveRows.map((l) => this.mapLeaveRow(l, displayName)),
      capacityRules: capRows.map((c) => this.mapCapacityRow(c)),
      profileChangeRequests: reqRows.map((pr) => ({
        id: pr.id,
        summary: pr.requestedChangesSummary,
        status: pr.status === 'approved' ? 'APPROVED' : pr.status === 'rejected' ? 'DECLINED' : 'PENDING',
        createdAtIso: pr.createdAt.toISOString(),
        version: pr.version,
      })),
      hasPublishedSnapshot: Boolean(row.approvedPublicSnapshot),
      approvedPublicSnapshotDto: row.approvedPublicSnapshot
        ? (row.approvedPublicSnapshot as unknown as ConsultantPublicDTO)
        : null,
      publicPreviewDto: this.buildPublicPreviewDto({
        row,
        primarySpecSlug: (primarySpec?.slug as SpecialitySlug) ?? 'general-medicine',
        additionalSpecSlugs: assignments
          .filter((a) => !a.isPrimary && a.relationshipStatus === 'ACTIVE')
          .map((a) => a.specialitySlug),
        qualifications,
        fees,
      }),
    };
  }

  async findConsultantVersionBySlug(slug: string) {
    const rows = await this.db
      .select({ id: consultants.id, slug: consultants.slug })
      .from(consultants)
      .where(eq(consultants.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }

  async createConsultantProfile(input: {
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
  }): Promise<AdminConsultantDossierDTO> {
    const [created] = await this.db
      .insert(consultants)
      .values({
        slug: input.slug,
        fullName: input.fullName,
        approvedTitle: input.approvedTitle,
        designationEn: input.designation?.en ?? null,
        designationTe: input.designation?.te ?? null,
        qualifications: input.qualificationsSummary,
        registrationNumber: input.registrationNumber,
        registrationAuthority: input.registrationAuthority,
        registrationVerified: false,
        specialityId: input.primarySpecialityId,
        biographyEn: input.biography?.en ?? null,
        biographyTe: input.biography?.te ?? null,
        languagesSpoken: [...input.languagesSpoken],
        portraitAssetKey: input.portraitAssetKey,
        portraitAltEn: input.portraitAlt?.en ?? null,
        portraitAltTe: input.portraitAlt?.te ?? null,
        portraitConsentApproved: input.portraitConsentApproved,
        consultationTypes: [...input.consultationTypes],
        schedulingMode: input.schedulingMode,
        generalConsultationScheduleEn: input.generalConsultationSchedule?.en ?? null,
        generalConsultationScheduleTe: input.generalConsultationSchedule?.te ?? null,
        verifiedYearsOfExperience: input.verifiedYearsOfExperience,
        clinicalInterestsJson: [...input.clinicalInterests],
        seoTitleEn: input.seoTitle?.en ?? null,
        seoTitleTe: input.seoTitle?.te ?? null,
        seoDescriptionEn: input.seoDescription?.en ?? null,
        seoDescriptionTe: input.seoDescription?.te ?? null,
        displayOrder: input.displayOrder,
        isActive: true,
        operationalStatus: 'ACTIVE',
        appointmentRequestEligible: false,
        onlineConsultationEligible: false,
        publicationStatus: 'unpublished',
        verificationStatus: 'pending_review',
        registrationVerificationState: 'UNVERIFIED',
        profileWorkflowStatus: 'DRAFT',
        sourceReference: input.sourceReference,
      })
      .returning();

    if (!created) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create consultant record.',
      });
    }

    await this.upsertConsultantSpecialityAssignments({
      consultantId: created.id,
      primarySpecialityId: input.primarySpecialityId,
      additionalSpecialityIds: input.additionalSpecialityIds,
      verificationStatus: 'pending_review',
    });

    const dossier = await this.findConsultantDossier(created.id);
    if (!dossier) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Newly created consultant dossier not found.',
      });
    }
    return dossier;
  }

  async updateConsultantProfileWithOptimisticLock(input: {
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
  }): Promise<AdminConsultantDossierDTO> {
    const rows = await this.db
      .update(consultants)
      .set({
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.approvedTitle !== undefined
          ? { approvedTitle: input.approvedTitle }
          : {}),
        ...(input.designation !== undefined
          ? {
              designationEn: input.designation?.en ?? null,
              designationTe: input.designation?.te ?? null,
            }
          : {}),
        ...(input.primarySpecialityId !== undefined
          ? { specialityId: input.primarySpecialityId }
          : {}),
        ...(input.qualificationsSummary !== undefined
          ? { qualifications: input.qualificationsSummary }
          : {}),
        ...(input.biography !== undefined
          ? {
              biographyEn: input.biography?.en ?? null,
              biographyTe: input.biography?.te ?? null,
            }
          : {}),
        ...(input.verifiedYearsOfExperience !== undefined
          ? { verifiedYearsOfExperience: input.verifiedYearsOfExperience }
          : {}),
        ...(input.clinicalInterests !== undefined
          ? { clinicalInterestsJson: [...input.clinicalInterests] }
          : {}),
        ...(input.languagesSpoken !== undefined
          ? { languagesSpoken: [...input.languagesSpoken] }
          : {}),
        ...(input.portraitAssetKey !== undefined
          ? { portraitAssetKey: input.portraitAssetKey }
          : {}),
        ...(input.portraitAlt !== undefined
          ? {
              portraitAltEn: input.portraitAlt?.en ?? null,
              portraitAltTe: input.portraitAlt?.te ?? null,
            }
          : {}),
        ...(input.portraitConsentApproved !== undefined
          ? { portraitConsentApproved: input.portraitConsentApproved }
          : {}),
        ...(input.consultationTypes !== undefined
          ? { consultationTypes: [...input.consultationTypes] }
          : {}),
        ...(input.schedulingMode !== undefined
          ? { schedulingMode: input.schedulingMode }
          : {}),
        ...(input.generalConsultationSchedule !== undefined
          ? {
              generalConsultationScheduleEn:
                input.generalConsultationSchedule?.en ?? null,
              generalConsultationScheduleTe:
                input.generalConsultationSchedule?.te ?? null,
            }
          : {}),
        ...(input.onlineConsultationEligible !== undefined
          ? { onlineConsultationEligible: input.onlineConsultationEligible }
          : {}),
        ...(input.appointmentRequestEligible !== undefined
          ? { appointmentRequestEligible: input.appointmentRequestEligible }
          : {}),
        ...(input.displayOrder !== undefined
          ? { displayOrder: input.displayOrder }
          : {}),
        ...(input.registrationNumber !== undefined
          ? { registrationNumber: input.registrationNumber }
          : {}),
        ...(input.registrationAuthority !== undefined
          ? { registrationAuthority: input.registrationAuthority }
          : {}),
        ...(input.seoTitle !== undefined
          ? {
              seoTitleEn: input.seoTitle?.en ?? null,
              seoTitleTe: input.seoTitle?.te ?? null,
            }
          : {}),
        ...(input.seoDescription !== undefined
          ? {
              seoDescriptionEn: input.seoDescription?.en ?? null,
              seoDescriptionTe: input.seoDescription?.te ?? null,
            }
          : {}),
        ...(input.profileWorkflowStatus !== undefined
          ? { profileWorkflowStatus: input.profileWorkflowStatus }
          : {}),
      })
      .where(
        and(
          eq(consultants.id, input.consultantId),
          eq(consultants.version, input.expectedVersion),
        ),
      )
      .returning({ id: consultants.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Optimistic lock failure updating consultant ${input.consultantId}.`,
      });
    }

    const dossier = await this.findConsultantDossier(input.consultantId);
    if (!dossier) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Updated consultant not found.',
      });
    }
    return dossier;
  }

  async upsertConsultantSpecialityAssignments(input: {
    readonly consultantId: string;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds: ReadonlyArray<string>;
    readonly verificationStatus?: VerificationStatus;
  }): Promise<ReadonlyArray<ConsultantSpecialityAssignmentEntity>> {
    const allIds = Array.from(
      new Set([input.primarySpecialityId, ...input.additionalSpecialityIds]),
    );
    const existing = await this.db
      .select()
      .from(consultantSpecialities)
      .where(eq(consultantSpecialities.consultantId, input.consultantId));

    // Deactivate removed assignments (preserving history without destructive hard deletion of referenced specs)
    for (const row of existing) {
      if (!allIds.includes(row.specialityId)) {
        await this.db
          .update(consultantSpecialities)
          .set({ relationshipStatus: 'INACTIVE', isPrimary: false })
          .where(eq(consultantSpecialities.id, row.id));
      }
    }

    for (const sid of allIds) {
      const isPrimary = sid === input.primarySpecialityId;
      await this.db
        .insert(consultantSpecialities)
        .values({
          consultantId: input.consultantId,
          specialityId: sid,
          isPrimary,
          relationshipStatus: 'ACTIVE',
          verificationStatus: input.verificationStatus ?? 'pending_review',
        })
        .onConflictDoUpdate({
          target: [
            consultantSpecialities.consultantId,
            consultantSpecialities.specialityId,
          ],
          set: {
            isPrimary,
            relationshipStatus: 'ACTIVE',
            ...(input.verificationStatus
              ? { verificationStatus: input.verificationStatus }
              : {}),
          },
        });
    }

    const dossier = await this.findConsultantDossier(input.consultantId);
    return dossier?.specialityAssignments ?? [];
  }

  async addQualification(input: {
    readonly consultantId: string;
    readonly degreeName: string;
    readonly institution: string | null;
    readonly completionYear: number | null;
    readonly trainingNote: LocalizedText | null;
    readonly displayOrder: number;
  }): Promise<ConsultantQualificationGovernanceEntity> {
    const [inserted] = await this.db
      .insert(consultantQualifications)
      .values({
        consultantId: input.consultantId,
        degreeName: input.degreeName,
        institution: input.institution,
        completionYear: input.completionYear,
        trainingNoteEn: input.trainingNote?.en ?? null,
        trainingNoteTe: input.trainingNote?.te ?? null,
        approvedForPublic: false,
        verificationStatus: 'pending_review',
        displayOrder: input.displayOrder,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create qualification entry.',
      });
    }
    return this.mapQualificationRow(inserted);
  }

  async updateQualification(input: {
    readonly qualificationId: string;
    readonly consultantId: string;
    readonly degreeName?: string;
    readonly institution?: string | null;
    readonly completionYear?: number | null;
    readonly trainingNote?: LocalizedText | null;
    readonly displayOrder?: number;
  }): Promise<ConsultantQualificationGovernanceEntity> {
    const rows = await this.db
      .update(consultantQualifications)
      .set({
        updatedAt: new Date(),
        ...(input.degreeName !== undefined ? { degreeName: input.degreeName } : {}),
        ...(input.institution !== undefined
          ? { institution: input.institution }
          : {}),
        ...(input.completionYear !== undefined
          ? { completionYear: input.completionYear }
          : {}),
        ...(input.trainingNote !== undefined
          ? {
              trainingNoteEn: input.trainingNote?.en ?? null,
              trainingNoteTe: input.trainingNote?.te ?? null,
            }
          : {}),
        ...(input.displayOrder !== undefined
          ? { displayOrder: input.displayOrder }
          : {}),
        // Edits require re-verification before publication
        verificationStatus: 'pending_review',
        approvedForPublic: false,
      })
      .where(
        and(
          eq(consultantQualifications.id, input.qualificationId),
          eq(consultantQualifications.consultantId, input.consultantId),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Qualification entry not found.',
      });
    }
    return this.mapQualificationRow(rows[0]);
  }

  async verifyQualification(input: {
    readonly qualificationId: string;
    readonly consultantId: string;
    readonly verificationStatus: VerificationStatus;
    readonly approvedForPublic: boolean;
    readonly verifiedByStaffId: string;
    readonly verifiedAt: Date;
  }): Promise<ConsultantQualificationGovernanceEntity> {
    const rows = await this.db
      .update(consultantQualifications)
      .set({
        verificationStatus: input.verificationStatus,
        approvedForPublic:
          input.verificationStatus === 'verified'
            ? input.approvedForPublic
            : false,
        verifiedByStaffId: input.verifiedByStaffId,
        verifiedAt: input.verifiedAt,
        updatedAt: input.verifiedAt,
      })
      .where(
        and(
          eq(consultantQualifications.id, input.qualificationId),
          eq(consultantQualifications.consultantId, input.consultantId),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Qualification entry not found.',
      });
    }
    return this.mapQualificationRow(rows[0]);
  }

  async reorderQualifications(
    consultantId: string,
    orderedQualificationIds: ReadonlyArray<string>,
  ): Promise<void> {
    for (let i = 0; i < orderedQualificationIds.length; i += 1) {
      await this.db
        .update(consultantQualifications)
        .set({ displayOrder: i, updatedAt: new Date() })
        .where(
          and(
            eq(consultantQualifications.id, orderedQualificationIds[i]!),
            eq(consultantQualifications.consultantId, consultantId),
          ),
        );
    }
  }

  async deleteQualification(
    qualificationId: string,
    consultantId: string,
  ): Promise<void> {
    await this.db
      .delete(consultantQualifications)
      .where(
        and(
          eq(consultantQualifications.id, qualificationId),
          eq(consultantQualifications.consultantId, consultantId),
        ),
      );
  }

  async verifyConsultantRegistration(input: {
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
  }): Promise<AdminConsultantDossierDTO> {
    const isVerified = input.registrationVerificationState === 'VERIFIED';
    const rows = await this.db
      .update(consultants)
      .set({
        registrationVerificationState: input.registrationVerificationState,
        verificationStatus: input.verificationStatus,
        registrationVerified: isVerified,
        registrationNumber: input.registrationNumber,
        registrationAuthority: input.registrationAuthority,
        registrationVerificationSource: input.verificationSource,
        registrationInternalNotes: input.internalVerificationNotes,
        registrationDisplayApproved: isVerified
          ? input.registrationDisplayApproved
          : false,
        registrationReverificationDueAt: input.reverificationDueAt,
        registrationVerifiedByStaffId: input.verifiedByStaffId,
        lastVerifiedAt: isVerified ? input.verifiedAt : null,
        updatedAt: input.verifiedAt,
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(consultants.id, input.consultantId),
          eq(consultants.version, input.expectedVersion),
        ),
      )
      .returning({ id: consultants.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure verifying consultant registration.',
      });
    }
    const dossier = await this.findConsultantDossier(input.consultantId);
    if (!dossier) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Consultant not found.',
      });
    }
    return dossier;
  }

  async transitionConsultantPublicationWorkflow(input: {
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly profileWorkflowStatus: ConsultantPublicationWorkflowState;
    readonly publicationStatus: PublicationState;
    readonly approvedPublicSnapshot?: Readonly<Record<string, unknown>> | null;
    readonly publishedByStaffId?: string | null;
    readonly publishedAt?: Date | null;
  }): Promise<AdminConsultantDossierDTO> {
    const rows = await this.db
      .update(consultants)
      .set({
        profileWorkflowStatus: input.profileWorkflowStatus,
        publicationStatus: input.publicationStatus,
        ...(input.publicationStatus === 'published' ? { isActive: true } : {}),
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.approvedPublicSnapshot !== undefined
          ? {
              approvedPublicSnapshot: input.approvedPublicSnapshot
                ? { ...input.approvedPublicSnapshot }
                : null,
            }
          : {}),
        ...(input.publishedByStaffId !== undefined
          ? { lastPublishedByStaffId: input.publishedByStaffId }
          : {}),
        ...(input.publishedAt !== undefined
          ? { lastPublishedAt: input.publishedAt }
          : {}),
      })
      .where(
        and(
          eq(consultants.id, input.consultantId),
          eq(consultants.version, input.expectedVersion),
        ),
      )
      .returning({ id: consultants.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure updating consultant publication state.',
      });
    }

    const dossier = await this.findConsultantDossier(input.consultantId);
    if (!dossier) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Consultant not found.',
      });
    }
    return dossier;
  }

  async transitionConsultantOperationalStatus(input: {
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly operationalStatus: ConsultantOperationalStatus;
    readonly isActive: boolean;
    readonly appointmentRequestEligible: boolean;
  }): Promise<AdminConsultantDossierDTO> {
    const rows = await this.db
      .update(consultants)
      .set({
        operationalStatus: input.operationalStatus,
        isActive: input.isActive,
        appointmentRequestEligible: input.appointmentRequestEligible,
        ...(input.operationalStatus === 'ARCHIVED'
          ? {
              publicationStatus: 'archived',
              profileWorkflowStatus: 'ARCHIVED',
            }
          : {}),
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(consultants.id, input.consultantId),
          eq(consultants.version, input.expectedVersion),
        ),
      )
      .returning({ id: consultants.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure changing consultant operational status.',
      });
    }
    const dossier = await this.findConsultantDossier(input.consultantId);
    if (!dossier) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Consultant not found.',
      });
    }
    return dossier;
  }

  async submitConsultantProfileChangeRequest(input: {
    readonly consultantId: string;
    readonly submittedByStaffId: string;
    readonly requestedChangesSummary: Readonly<Record<string, unknown>>;
  }) {
    const [inserted] = await this.db
      .insert(consultantProfileChangeRequests)
      .values({
        consultantId: input.consultantId,
        submittedByStaffId: input.submittedByStaffId,
        requestedChangesSummary: { ...input.requestedChangesSummary },
        status: 'pending_review',
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to submit profile change request.',
      });
    }
    return { id: inserted.id, version: inserted.version };
  }

  async listManagedMediaAssets(category?: string) {
    const rows = category
      ? await this.db
          .select()
          .from(managedMediaAssets)
          .where(eq(managedMediaAssets.category, category))
          .orderBy(desc(managedMediaAssets.createdAt))
          .limit(100)
      : await this.db
          .select()
          .from(managedMediaAssets)
          .orderBy(desc(managedMediaAssets.createdAt))
          .limit(100);
    return rows.map((r) => this.mapMediaRow(r));
  }

  async registerManagedMediaAsset(input: {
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
    readonly storageProviderStatus:
      | 'storage_unavailable'
      | 'approved_registry'
      | 'uploaded';
    readonly createdByStaffId: string;
  }) {
    const [inserted] = await this.db
      .insert(managedMediaAssets)
      .values({
        assetKey: input.assetKey,
        objectKey: input.objectKey,
        category: input.category,
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        width: input.width,
        height: input.height,
        altEn: input.altEn,
        altTe: input.altTe,
        provenance: input.provenance,
        consentApproved: input.consentApproved,
        publicationEligible: input.publicationEligible,
        storageProviderStatus: input.storageProviderStatus,
        createdByStaffId: input.createdByStaffId,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to register media asset metadata.',
      });
    }
    return this.mapMediaRow(inserted);
  }

  async listSpecialitiesGovernance(): Promise<
    ReadonlyArray<AdminSpecialityGovernanceDTO>
  > {
    const [specRows, govRows, consultantRows, linkRows] = await Promise.all([
      this.db.select().from(specialities).orderBy(asc(specialities.displayOrder)),
      this.db.select().from(specialityGovernanceProfiles),
      this.db.select().from(consultants),
      this.db
        .select()
        .from(consultantSpecialities)
        .where(eq(consultantSpecialities.relationshipStatus, 'ACTIVE')),
    ]);

    const govMap = new Map(govRows.map((g) => [g.specialityId, g]));
    const consultantMap = new Map(consultantRows.map((c) => [c.id, c]));

    return specRows.map((sp) => {
      const gov = govMap.get(sp.id);
      const assigned = new Map<
        string,
        AdminSpecialityGovernanceDTO['assignedConsultants'][number]
      >();
      for (const c of consultantRows) {
        if (c.specialityId === sp.id) {
          assigned.set(c.id, {
            consultantId: c.id,
            displayName: mapDisplayName(c.approvedTitle, c.fullName),
            isPrimary: true,
            verificationStatus: c.verificationStatus,
            publicationStatus: c.publicationStatus,
          });
        }
      }
      for (const l of linkRows) {
        if (l.specialityId !== sp.id) continue;
        const c = consultantMap.get(l.consultantId);
        if (c && !assigned.has(c.id)) {
          assigned.set(c.id, {
            consultantId: c.id,
            displayName: mapDisplayName(c.approvedTitle, c.fullName),
            isPrimary: l.isPrimary,
            verificationStatus: c.verificationStatus,
            publicationStatus: c.publicationStatus,
          });
        }
      }

      const assignedList = Array.from(assigned.values());
      return {
        id: sp.id,
        slug: sp.slug as SpecialitySlug,
        name: { en: sp.nameEn, te: sp.nameTe },
        summary: { en: sp.summaryEn, te: sp.summaryTe },
        displayOrder: sp.displayOrder,
        verificationStatus: sp.verificationStatus,
        publicationStatus: sp.publicationStatus,
        appointmentRequestEligible: sp.appointmentRequestEligible,
        isActive: sp.isActive,
        headline:
          gov?.headlineEn && gov?.headlineTe
            ? { en: gov.headlineEn, te: gov.headlineTe }
            : null,
        introduction: gov?.introductionJson ?? [],
        approvedServices: gov?.approvedServicesJson ?? [],
        faqs: gov?.faqsJson ?? [],
        heroImageAssetId: gov?.heroImageAssetId ?? null,
        seo: {
          title:
            gov?.seoTitleEn && gov?.seoTitleTe
              ? { en: gov.seoTitleEn, te: gov.seoTitleTe }
              : null,
          description:
            gov?.seoDescriptionEn && gov?.seoDescriptionTe
              ? { en: gov.seoDescriptionEn, te: gov.seoDescriptionTe }
              : null,
        },
        medicalReviewStatus:
          gov?.medicalReviewStatus === 'reviewed'
            ? 'reviewed'
            : 'pending_medical_review',
        reviewedByStaffId: gov?.reviewedByStaffId ?? null,
        lastReviewedAtIso:
          gov?.lastReviewedAt?.toISOString() ??
          sp.lastVerifiedAt?.toISOString() ??
          null,
        assignedConsultantCount: assignedList.length,
        assignedConsultants: assignedList,
        version: sp.version,
      };
    });
  }

  async findSpecialityGovernanceById(specialityId: string) {
    const all = await this.listSpecialitiesGovernance();
    return all.find((s) => s.id === specialityId) ?? null;
  }

  async updateSpecialityGovernance(input: {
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
  }) {
    const rows = await this.db
      .update(specialities)
      .set({
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.name !== undefined
          ? { nameEn: input.name.en, nameTe: input.name.te }
          : {}),
        ...(input.summary !== undefined
          ? { summaryEn: input.summary.en, summaryTe: input.summary.te }
          : {}),
        ...(input.displayOrder !== undefined
          ? { displayOrder: input.displayOrder }
          : {}),
        ...(input.appointmentRequestEligible !== undefined
          ? { appointmentRequestEligible: input.appointmentRequestEligible }
          : {}),
      })
      .where(
        and(
          eq(specialities.id, input.specialityId),
          eq(specialities.version, input.expectedVersion),
        ),
      )
      .returning({ id: specialities.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure updating speciality.',
      });
    }

    await this.db
      .insert(specialityGovernanceProfiles)
      .values({
        specialityId: input.specialityId,
        headlineEn: input.headline?.en ?? null,
        headlineTe: input.headline?.te ?? null,
        introductionJson: input.introduction ? [...input.introduction] : [],
        approvedServicesJson: input.approvedServices
          ? [...input.approvedServices]
          : [],
        faqsJson: input.faqs ? [...input.faqs] : [],
        heroImageAssetId: input.heroImageAssetId ?? null,
        seoTitleEn: input.seoTitle?.en ?? null,
        seoTitleTe: input.seoTitle?.te ?? null,
        seoDescriptionEn: input.seoDescription?.en ?? null,
        seoDescriptionTe: input.seoDescription?.te ?? null,
        medicalReviewStatus: 'pending_medical_review',
      })
      .onConflictDoUpdate({
        target: specialityGovernanceProfiles.specialityId,
        set: {
          updatedAt: new Date(),
          ...(input.headline !== undefined
            ? {
                headlineEn: input.headline?.en ?? null,
                headlineTe: input.headline?.te ?? null,
              }
            : {}),
          ...(input.introduction !== undefined
            ? { introductionJson: [...input.introduction] }
            : {}),
          ...(input.approvedServices !== undefined
            ? { approvedServicesJson: [...input.approvedServices] }
            : {}),
          ...(input.faqs !== undefined ? { faqsJson: [...input.faqs] } : {}),
          ...(input.heroImageAssetId !== undefined
            ? { heroImageAssetId: input.heroImageAssetId }
            : {}),
          ...(input.seoTitle !== undefined
            ? {
                seoTitleEn: input.seoTitle?.en ?? null,
                seoTitleTe: input.seoTitle?.te ?? null,
              }
            : {}),
          ...(input.seoDescription !== undefined
            ? {
                seoDescriptionEn: input.seoDescription?.en ?? null,
                seoDescriptionTe: input.seoDescription?.te ?? null,
              }
            : {}),
          ...(input.resetMedicalReview
            ? { medicalReviewStatus: 'pending_medical_review' }
            : {}),
        },
      });

    const updated = await this.findSpecialityGovernanceById(input.specialityId);
    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Speciality not found after update.',
      });
    }
    return updated;
  }

  async reviewSpecialityClinicalContent(input: {
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly verificationStatus: VerificationStatus;
    readonly medicalReviewStatus: 'pending_medical_review' | 'reviewed';
    readonly reviewedByStaffId: string;
    readonly reviewedAt: Date;
  }) {
    const rows = await this.db
      .update(specialities)
      .set({
        verificationStatus: input.verificationStatus,
        lastVerifiedAt: input.reviewedAt,
        updatedAt: input.reviewedAt,
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(specialities.id, input.specialityId),
          eq(specialities.version, input.expectedVersion),
        ),
      )
      .returning({ id: specialities.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Speciality clinical review version conflict.',
      });
    }

    await this.db
      .insert(specialityGovernanceProfiles)
      .values({
        specialityId: input.specialityId,
        medicalReviewStatus: input.medicalReviewStatus,
        reviewedByStaffId: input.reviewedByStaffId,
        lastReviewedAt: input.reviewedAt,
      })
      .onConflictDoUpdate({
        target: specialityGovernanceProfiles.specialityId,
        set: {
          medicalReviewStatus: input.medicalReviewStatus,
          reviewedByStaffId: input.reviewedByStaffId,
          lastReviewedAt: input.reviewedAt,
          updatedAt: input.reviewedAt,
        },
      });

    const updated = await this.findSpecialityGovernanceById(input.specialityId);
    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Speciality not found.',
      });
    }
    return updated;
  }

  async publishSpecialityGovernance(input: {
    readonly specialityId: string;
    readonly expectedVersion: number;
    readonly publicationStatus: PublicationState;
  }) {
    const rows = await this.db
      .update(specialities)
      .set({
        publicationStatus: input.publicationStatus,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(specialities.id, input.specialityId),
          eq(specialities.version, input.expectedVersion),
        ),
      )
      .returning({ id: specialities.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Speciality publication version conflict.',
      });
    }
    const updated = await this.findSpecialityGovernanceById(input.specialityId);
    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Speciality not found.',
      });
    }
    return updated;
  }

  async upsertConsultationFee(input: {
    readonly feeId?: string;
    readonly consultantId: string;
    readonly expectedVersion?: number;
    readonly consultationType: ConsultationTypeCode;
    readonly amountMinorUnits: number;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate: string | null;
  }): Promise<ConsultantConsultationFeeEntity> {
    if (input.feeId && input.expectedVersion !== undefined) {
      const rows = await this.db
        .update(consultantConsultationFees)
        .set({
          consultationType: input.consultationType,
          amountMinorUnits: input.amountMinorUnits,
          effectiveStartDate: input.effectiveStartDate,
          effectiveEndDate: input.effectiveEndDate,
          approvalStatus: 'pending_review',
          approvedForPublic: false,
          updatedAt: new Date(),
          version: input.expectedVersion + 1,
        })
        .where(
          and(
            eq(consultantConsultationFees.id, input.feeId),
            eq(consultantConsultationFees.consultantId, input.consultantId),
            eq(consultantConsultationFees.version, input.expectedVersion),
          ),
        )
        .returning();
      if (!rows[0]) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Consultation fee optimistic lock conflict.',
        });
      }
      return this.mapFeeRow(rows[0]);
    }

    const [inserted] = await this.db
      .insert(consultantConsultationFees)
      .values({
        consultantId: input.consultantId,
        consultationType: input.consultationType,
        amountMinorUnits: input.amountMinorUnits,
        currency: 'INR',
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate,
        approvalStatus: 'pending_review',
        approvedForPublic: false,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create consultation fee entry.',
      });
    }
    return this.mapFeeRow(inserted);
  }

  async approveConsultationFee(input: {
    readonly feeId: string;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly approvalStatus: ApprovalState;
    readonly approvedForPublic: boolean;
    readonly approvedByStaffId: string;
    readonly approvedAt: Date;
  }) {
    const rows = await this.db
      .update(consultantConsultationFees)
      .set({
        approvalStatus: input.approvalStatus,
        approvedForPublic:
          input.approvalStatus === 'approved' ? input.approvedForPublic : false,
        approvedByStaffId: input.approvedByStaffId,
        approvedAt: input.approvedAt,
        updatedAt: input.approvedAt,
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(consultantConsultationFees.id, input.feeId),
          eq(consultantConsultationFees.consultantId, input.consultantId),
          eq(consultantConsultationFees.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Consultation fee approval version conflict.',
      });
    }

    // Also mirror primary approved fee cleanly on legacy summary column when approved in_person
    if (rows[0].approvalStatus === 'approved' && rows[0].approvedForPublic) {
      await this.db
        .update(consultants)
        .set({
          consultationFeeMinorUnits: rows[0].amountMinorUnits,
          feeApproved: true,
        })
        .where(eq(consultants.id, input.consultantId));
    }

    return this.mapFeeRow(rows[0]);
  }

  async listSchedulesByConsultant(consultantId: string) {
    const rows = await this.db
      .select()
      .from(consultantSchedules)
      .where(eq(consultantSchedules.consultantId, consultantId))
      .orderBy(asc(consultantSchedules.dayOfWeek), asc(consultantSchedules.startTime));
    return rows.map((r) => this.mapScheduleRow(r));
  }

  async findScheduleRuleById(ruleId: string) {
    const rows = await this.db
      .select()
      .from(consultantSchedules)
      .where(eq(consultantSchedules.id, ruleId))
      .limit(1);
    return rows[0] ? this.mapScheduleRow(rows[0]) : null;
  }

  async createScheduleRule(input: {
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
  }) {
    const [inserted] = await this.db
      .insert(consultantSchedules)
      .values({
        consultantId: input.consultantId,
        dayOfWeek: input.dayOfWeek,
        sessionId: input.sessionId,
        consultationType: input.consultationType,
        startTime: input.startTime24,
        endTime: input.endTime24,
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate,
        timezone: 'Asia/Kolkata',
        slotDurationMinutes: input.slotDurationMinutes,
        approvedCapacity: input.approvedCapacity,
        appointmentRequestEligible: input.appointmentRequestEligible,
        approvalStatus: input.approvalStatus,
        isActive: input.isActive,
        isApproved: input.approvalStatus === 'approved',
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create consultant schedule rule.',
      });
    }
    return this.mapScheduleRow(inserted);
  }

  async updateScheduleRuleWithOptimisticLock(input: {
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
  }) {
    const rows = await this.db
      .update(consultantSchedules)
      .set({
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.startTime24 !== undefined ? { startTime: input.startTime24 } : {}),
        ...(input.endTime24 !== undefined ? { endTime: input.endTime24 } : {}),
        ...(input.effectiveStartDate !== undefined
          ? { effectiveStartDate: input.effectiveStartDate }
          : {}),
        ...(input.effectiveEndDate !== undefined
          ? { effectiveEndDate: input.effectiveEndDate }
          : {}),
        ...(input.slotDurationMinutes !== undefined
          ? { slotDurationMinutes: input.slotDurationMinutes }
          : {}),
        ...(input.approvedCapacity !== undefined
          ? { approvedCapacity: input.approvedCapacity }
          : {}),
        ...(input.appointmentRequestEligible !== undefined
          ? { appointmentRequestEligible: input.appointmentRequestEligible }
          : {}),
        ...(input.approvalStatus !== undefined
          ? {
              approvalStatus: input.approvalStatus,
              isApproved: input.approvalStatus === 'approved',
            }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      })
      .where(
        and(
          eq(consultantSchedules.id, input.ruleId),
          eq(consultantSchedules.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Consultant schedule version conflict.',
      });
    }
    return this.mapScheduleRow(rows[0]);
  }

  async listCapacityRules(params: { readonly consultantId?: string }) {
    const rows = params.consultantId
      ? await this.db
          .select()
          .from(consultationCapacityRules)
          .where(eq(consultationCapacityRules.consultantId, params.consultantId))
          .orderBy(desc(consultationCapacityRules.createdAt))
      : await this.db
          .select()
          .from(consultationCapacityRules)
          .orderBy(desc(consultationCapacityRules.createdAt))
          .limit(200);
    return rows.map((r) => this.mapCapacityRow(r));
  }

  async upsertCapacityRule(input: {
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
  }) {
    if (input.ruleId && input.expectedVersion !== undefined) {
      const rows = await this.db
        .update(consultationCapacityRules)
        .set({
          consultationType: input.consultationType,
          sessionId: input.sessionId,
          specificDate: input.specificDate,
          schedulingMode: input.schedulingMode,
          maxConfirmedAppointments: input.maxConfirmedAppointments,
          slotDurationMinutes: input.slotDurationMinutes,
          effectiveStartDate: input.effectiveStartDate,
          effectiveEndDate: input.effectiveEndDate,
          approvalStatus: input.approvalStatus,
          isActive: input.isActive,
          updatedAt: new Date(),
          version: input.expectedVersion + 1,
        })
        .where(
          and(
            eq(consultationCapacityRules.id, input.ruleId),
            eq(consultationCapacityRules.version, input.expectedVersion),
          ),
        )
        .returning();
      if (!rows[0]) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Capacity rule optimistic lock conflict.',
        });
      }
      return this.mapCapacityRow(rows[0]);
    }

    const [inserted] = await this.db
      .insert(consultationCapacityRules)
      .values({
        consultantId: input.consultantId,
        consultationType: input.consultationType,
        sessionId: input.sessionId,
        specificDate: input.specificDate,
        schedulingMode: input.schedulingMode,
        maxConfirmedAppointments: input.maxConfirmedAppointments,
        slotDurationMinutes: input.slotDurationMinutes,
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate,
        approvalStatus: input.approvalStatus,
        isActive: input.isActive,
        createdByStaffId: input.createdByStaffId,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create capacity rule.',
      });
    }
    return this.mapCapacityRow(inserted);
  }

  async listLeaveRequests(params: {
    readonly consultantId?: string;
    readonly status?: ConsultantLeaveStatus;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly pagination?: AdminPaginationParams;
  }) {
    const conditions = [];
    if (params.consultantId) {
      conditions.push(eq(consultantLeaveRequests.consultantId, params.consultantId));
    }
    if (params.status) {
      conditions.push(eq(consultantLeaveRequests.status, params.status));
    }
    if (params.dateFromIso) {
      conditions.push(gte(consultantLeaveRequests.leaveEndDate, params.dateFromIso));
    }
    if (params.dateToIso) {
      conditions.push(lte(consultantLeaveRequests.leaveStartDate, params.dateToIso));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const rows = whereClause
      ? await this.db
          .select()
          .from(consultantLeaveRequests)
          .where(whereClause)
          .orderBy(desc(consultantLeaveRequests.createdAt))
          .limit(clampLimit(params.pagination?.limit ?? 50))
          .offset(clampOffset(params.pagination?.offset ?? 0))
      : await this.db
          .select()
          .from(consultantLeaveRequests)
          .orderBy(desc(consultantLeaveRequests.createdAt))
          .limit(clampLimit(params.pagination?.limit ?? 50))
          .offset(clampOffset(params.pagination?.offset ?? 0));

    const cIds = Array.from(new Set(rows.map((r) => r.consultantId)));
    const cRows =
      cIds.length > 0
        ? await this.db
            .select({
              id: consultants.id,
              approvedTitle: consultants.approvedTitle,
              fullName: consultants.fullName,
            })
            .from(consultants)
            .where(inArray(consultants.id, cIds))
        : [];
    const nameMap = new Map(
      cRows.map((c) => [c.id, mapDisplayName(c.approvedTitle, c.fullName)]),
    );

    return rows.map((r) =>
      this.mapLeaveRow(r, nameMap.get(r.consultantId) ?? 'Consultant'),
    );
  }

  async findLeaveRequestById(leaveId: string) {
    const rows = await this.db
      .select()
      .from(consultantLeaveRequests)
      .where(eq(consultantLeaveRequests.id, leaveId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const cRows = await this.db
      .select({ approvedTitle: consultants.approvedTitle, fullName: consultants.fullName })
      .from(consultants)
      .where(eq(consultants.id, row.consultantId))
      .limit(1);
    return this.mapLeaveRow(
      row,
      cRows[0]
        ? mapDisplayName(cRows[0].approvedTitle, cRows[0].fullName)
        : 'Consultant',
    );
  }

  async createLeaveRequest(input: {
    readonly consultantId: string;
    readonly submittedByStaffId: string;
    readonly leaveStartDate: string;
    readonly leaveEndDate: string;
    readonly isFullDay: boolean;
    readonly startTime24: string | null;
    readonly endTime24: string | null;
    readonly reasonCategory: ConsultantLeaveReasonCategory;
  }) {
    const [inserted] = await this.db
      .insert(consultantLeaveRequests)
      .values({
        consultantId: input.consultantId,
        submittedByStaffId: input.submittedByStaffId,
        leaveStartDate: input.leaveStartDate,
        leaveEndDate: input.leaveEndDate,
        isFullDay: input.isFullDay,
        startTime: input.startTime24,
        endTime: input.endTime24,
        reasonCategory: input.reasonCategory,
        status: 'REQUESTED',
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create leave request.',
      });
    }
    const created = await this.findLeaveRequestById(inserted.id);
    return created!;
  }

  async updateLeaveRequestDecision(input: {
    readonly leaveId: string;
    readonly expectedVersion: number;
    readonly nextStatus: ConsultantLeaveStatus;
    readonly reviewedByStaffId?: string | null;
    readonly reviewedAt?: Date | null;
    readonly operationalImpactSummary?: ConsultantLeaveRequestEntity['operationalImpactSummary'];
  }) {
    const rows = await this.db
      .update(consultantLeaveRequests)
      .set({
        status: input.nextStatus,
        reviewedByStaffId: input.reviewedByStaffId ?? null,
        reviewedAt: input.reviewedAt ?? null,
        ...(input.operationalImpactSummary !== undefined
          ? { operationalImpactSnapshot: input.operationalImpactSummary }
          : {}),
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(consultantLeaveRequests.id, input.leaveId),
          eq(consultantLeaveRequests.version, input.expectedVersion),
        ),
      )
      .returning({ id: consultantLeaveRequests.id });

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Leave request version conflict.',
      });
    }
    return (await this.findLeaveRequestById(input.leaveId))!;
  }

  async listScheduleExceptions(params: {
    readonly consultantId?: string;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
  }) {
    const conditions = [eq(consultantScheduleExceptions.isActive, true)];
    if (params.consultantId) {
      conditions.push(
        eq(consultantScheduleExceptions.consultantId, params.consultantId),
      );
    }
    if (params.dateFromIso) {
      conditions.push(
        gte(consultantScheduleExceptions.exceptionDate, params.dateFromIso),
      );
    }
    if (params.dateToIso) {
      conditions.push(
        lte(consultantScheduleExceptions.exceptionDate, params.dateToIso),
      );
    }
    const rows = await this.db
      .select()
      .from(consultantScheduleExceptions)
      .where(and(...conditions))
      .orderBy(desc(consultantScheduleExceptions.exceptionDate))
      .limit(200);
    return rows.map((r) => this.mapExceptionRow(r));
  }

  async createScheduleException(input: {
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
  }) {
    const [inserted] = await this.db
      .insert(consultantScheduleExceptions)
      .values({
        consultantId: input.consultantId,
        exceptionDate: input.exceptionDate,
        kind: mapExceptionKindFromType(input.exceptionType),
        exceptionType: input.exceptionType,
        sessionScope: input.sessionScope,
        overrideStartTime: input.overrideStartTime24,
        overrideEndTime: input.overrideEndTime24,
        replacementCapacity: input.replacementCapacity,
        internalReason: input.internalReason,
        reasonSummaryEn: input.publicNote?.en ?? null,
        reasonSummaryTe: input.publicNote?.te ?? null,
        approvalStatus: input.approvalStatus,
        isActive: true,
        isApproved: input.approvalStatus === 'approved',
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create schedule exception.',
      });
    }
    return this.mapExceptionRow(inserted);
  }

  async listHospitalClosures(params: {
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
  }) {
    const conditions = [];
    if (params.dateFromIso) {
      conditions.push(gte(hospitalClosures.closureDate, params.dateFromIso));
    }
    if (params.dateToIso) {
      conditions.push(lte(hospitalClosures.closureDate, params.dateToIso));
    }
    const rows =
      conditions.length > 0
        ? await this.db
            .select()
            .from(hospitalClosures)
            .where(and(...conditions))
            .orderBy(desc(hospitalClosures.closureDate))
            .limit(100)
        : await this.db
            .select()
            .from(hospitalClosures)
            .orderBy(desc(hospitalClosures.closureDate))
            .limit(100);

    return rows.map((c) => ({
      id: c.id,
      closureDate: c.closureDate,
      serviceScope: c.serviceScope,
      specialityId: c.specialityId,
      sessionId: c.sessionId,
      publicInfo:
        c.publicInfoEn && c.publicInfoTe
          ? { en: c.publicInfoEn, te: c.publicInfoTe }
          : null,
      internalReason: c.internalReason,
      approvalStatus: c.approvalStatus,
      isActive: c.isActive,
    }));
  }

  async createHospitalClosure(input: {
    readonly closureDate: string;
    readonly serviceScope: HospitalClosureEntity['serviceScope'];
    readonly specialityId: string | null;
    readonly sessionId: 'morning' | 'evening' | null;
    readonly publicInfo: LocalizedText | null;
    readonly internalReason: string | null;
    readonly approvalStatus: ApprovalState;
  }): Promise<HospitalClosureEntity> {
    const [inserted] = await this.db
      .insert(hospitalClosures)
      .values({
        closureDate: input.closureDate,
        serviceScope: input.serviceScope,
        specialityId: input.specialityId,
        sessionId: input.sessionId,
        publicInfoEn: input.publicInfo?.en ?? null,
        publicInfoTe: input.publicInfo?.te ?? null,
        internalReason: input.internalReason,
        approvalStatus: input.approvalStatus,
        isActive: true,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create hospital closure notice.',
      });
    }

    return {
      id: inserted.id,
      closureDate: inserted.closureDate,
      serviceScope: inserted.serviceScope,
      specialityId: inserted.specialityId,
      sessionId: inserted.sessionId,
      publicInfo:
        inserted.publicInfoEn && inserted.publicInfoTe
          ? { en: inserted.publicInfoEn, te: inserted.publicInfoTe }
          : null,
      internalReason: inserted.internalReason,
      approvalStatus: inserted.approvalStatus,
      isActive: inserted.isActive,
    };
  }

  async updateHospitalClosureStatus(input: {
    readonly closureId: string;
    readonly isActive: boolean;
    readonly approvalStatus: ApprovalState;
  }) {
    const rows = await this.db
      .update(hospitalClosures)
      .set({
        isActive: input.isActive,
        approvalStatus: input.approvalStatus,
        updatedAt: new Date(),
      })
      .where(eq(hospitalClosures.id, input.closureId))
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Hospital closure record not found.',
      });
    }

    const c = rows[0];
    return {
      id: c.id,
      closureDate: c.closureDate,
      serviceScope: c.serviceScope,
      specialityId: c.specialityId,
      sessionId: c.sessionId,
      publicInfo:
        c.publicInfoEn && c.publicInfoTe
          ? { en: c.publicInfoEn, te: c.publicInfoTe }
          : null,
      internalReason: c.internalReason,
      approvalStatus: c.approvalStatus,
      isActive: c.isActive,
    };
  }

  async listConflictTasks(params: {
    readonly resolutionStatus?: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
    readonly consultantId?: string;
  }) {
    const conditions = [];
    if (params.resolutionStatus) {
      conditions.push(
        eq(scheduleConflictTasks.resolutionStatus, params.resolutionStatus),
      );
    }
    if (params.consultantId) {
      conditions.push(eq(scheduleConflictTasks.consultantId, params.consultantId));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const rows = whereClause
      ? await this.db
          .select()
          .from(scheduleConflictTasks)
          .where(whereClause)
          .orderBy(desc(scheduleConflictTasks.conflictDate))
          .limit(200)
      : await this.db
          .select()
          .from(scheduleConflictTasks)
          .orderBy(desc(scheduleConflictTasks.conflictDate))
          .limit(200);

    const cIds = Array.from(
      new Set(
        rows.map((r) => r.consultantId).filter((v): v is string => Boolean(v)),
      ),
    );
    const cRows =
      cIds.length > 0
        ? await this.db
            .select({
              id: consultants.id,
              approvedTitle: consultants.approvedTitle,
              fullName: consultants.fullName,
            })
            .from(consultants)
            .where(inArray(consultants.id, cIds))
        : [];
    const nameMap = new Map(
      cRows.map((c) => [c.id, mapDisplayName(c.approvedTitle, c.fullName)]),
    );

    return rows.map((r) =>
      this.mapConflictRow(
        r,
        r.consultantId ? nameMap.get(r.consultantId) ?? null : null,
      ),
    );
  }

  async createConflictTask(input: {
    readonly conflictType: ScheduleConflictType;
    readonly consultantId: string | null;
    readonly specialityId: string | null;
    readonly conflictDate: string;
    readonly affectedAppointmentIds: ReadonlyArray<string>;
    readonly sourceEntityType: string;
    readonly sourceEntityId: string | null;
  }) {
    const [inserted] = await this.db
      .insert(scheduleConflictTasks)
      .values({
        conflictType: input.conflictType,
        consultantId: input.consultantId,
        specialityId: input.specialityId,
        conflictDate: input.conflictDate,
        affectedAppointmentCount: input.affectedAppointmentIds.length,
        affectedAppointmentIds: [...input.affectedAppointmentIds],
        sourceEntityType: input.sourceEntityType,
        sourceEntityId: input.sourceEntityId,
        resolutionStatus: 'OPEN',
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create schedule conflict task.',
      });
    }
    const list = await this.listConflictTasks({});
    return list.find((item) => item.id === inserted.id)!;
  }

  async updateConflictTaskResolution(input: {
    readonly conflictId: string;
    readonly expectedVersion: number;
    readonly resolutionStatus: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
    readonly resolvedByStaffId: string | null;
    readonly resolvedAt: Date | null;
  }) {
    const rows = await this.db
      .update(scheduleConflictTasks)
      .set({
        resolutionStatus: input.resolutionStatus,
        resolvedByStaffId: input.resolvedByStaffId,
        resolvedAt: input.resolvedAt,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(scheduleConflictTasks.id, input.conflictId),
          eq(scheduleConflictTasks.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Conflict resolution task version conflict.',
      });
    }
    const list = await this.listConflictTasks({});
    return list.find((item) => item.id === rows[0]!.id)!;
  }

  async listActiveAllocationsForConsultant(
    consultantId: string,
    dateFromIso?: string,
    dateToIso?: string,
  ): Promise<ReadonlyArray<AppointmentAllocationEntity>> {
    const conditions = [
      eq(appointmentScheduleAllocations.consultantId, consultantId),
      eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
    ];
    if (dateFromIso) {
      conditions.push(gte(appointmentScheduleAllocations.slotDate, dateFromIso));
    }
    if (dateToIso) {
      conditions.push(lte(appointmentScheduleAllocations.slotDate, dateToIso));
    }

    const rows = await this.db
      .select()
      .from(appointmentScheduleAllocations)
      .where(and(...conditions))
      .orderBy(asc(appointmentScheduleAllocations.confirmedStartAt))
      .limit(500);

    return rows.map((r) => ({
      id: r.id,
      appointmentId: r.appointmentId,
      consultantId: r.consultantId,
      allocationMode: r.allocationMode,
      slotDate: r.slotDate,
      sessionId: r.sessionId,
      confirmedStartAt: r.confirmedStartAt,
      confirmedEndAt: r.confirmedEndAt,
      allocationStatus: r.allocationStatus,
      capacityResourceRef: r.capacityResourceRef,
      approvedCapacitySnapshot: r.approvedCapacitySnapshot,
      createdAt: r.createdAt,
      releasedAt: r.releasedAt,
      version: r.version,
    }));
  }

  async getConsolidatedScheduleCalendar(params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly consultantId?: string;
    readonly specialityId?: string;
    readonly consultationType?: ConsultationTypeCode;
  }): Promise<ConsolidatedScheduleCalendarDTO> {
    const dates: string[] = [];
    let cursor = params.dateFromIso;
    let guard = 0;
    while (cursor <= params.dateToIso && guard < 31) {
      dates.push(cursor);
      cursor = addCalendarDaysIso(cursor, 1);
      guard += 1;
    }

    const cConditions = [];
    if (params.consultantId) cConditions.push(eq(consultants.id, params.consultantId));
    if (params.specialityId)
      cConditions.push(eq(consultants.specialityId, params.specialityId));

    const [specRows, consultantRows] = await Promise.all([
      this.db.select().from(specialities).orderBy(asc(specialities.displayOrder)),
      cConditions.length > 0
        ? this.db.select().from(consultants).where(and(...cConditions))
        : this.db.select().from(consultants),
    ]);

    const cIds = consultantRows.map((c) => c.id);
    const [schedRows, leaveRows, excRows, closureRows, capRows, allocRows] =
      cIds.length > 0
        ? await Promise.all([
            this.db
              .select()
              .from(consultantSchedules)
              .where(inArray(consultantSchedules.consultantId, cIds)),
            this.listLeaveRequests({
              dateFromIso: params.dateFromIso,
              dateToIso: params.dateToIso,
            }),
            this.listScheduleExceptions({
              dateFromIso: params.dateFromIso,
              dateToIso: params.dateToIso,
            }),
            this.listHospitalClosures({
              dateFromIso: params.dateFromIso,
              dateToIso: params.dateToIso,
            }),
            this.db
              .select()
              .from(consultationCapacityRules)
              .where(inArray(consultationCapacityRules.consultantId, cIds)),
            this.db
              .select()
              .from(appointmentScheduleAllocations)
              .where(
                and(
                  eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
                  inArray(appointmentScheduleAllocations.consultantId, cIds),
                  gte(appointmentScheduleAllocations.slotDate, params.dateFromIso),
                  lte(appointmentScheduleAllocations.slotDate, params.dateToIso),
                ),
              ),
          ])
        : [[], [], [], [], [], []];

    const filteredScheds = schedRows
      .filter((s) =>
        params.consultationType ? s.consultationType === params.consultationType : true,
      )
      .map((s) => this.mapScheduleRow(s));

    const allocCounts: Record<string, number> = {};
    for (const al of allocRows) {
      const key = `${al.consultantId}:${al.slotDate}:${al.sessionId}`;
      allocCounts[key] = (allocCounts[key] ?? 0) + 1;
    }

    return {
      viewMode: dates.length <= 1 ? 'day' : dates.length <= 7 ? 'week' : 'month',
      dateFromIso: params.dateFromIso,
      dateToIso: params.dateToIso,
      dates,
      consultants: consultantRows.map((c) => ({
        id: c.id,
        displayName: mapDisplayName(c.approvedTitle, c.fullName),
        primarySpecialityId: c.specialityId,
        operationalStatus: c.operationalStatus,
      })),
      specialities: specRows.map((s) => ({
        id: s.id,
        name: { en: s.nameEn, te: s.nameTe },
      })),
      schedules: filteredScheds,
      leaveRequests: leaveRows.filter((l) => cIds.includes(l.consultantId)),
      exceptions: excRows.filter(
        (ex) => ex.consultantId === null || cIds.includes(ex.consultantId),
      ),
      closures: closureRows,
      capacityRules: capRows.map((c) => this.mapCapacityRow(c)),
      activeAllocationsCountByKey: allocCounts,
    };
  }

  async listPublishedPublicConsultantDossiers() {
    const rows = await this.db
      .select()
      .from(consultants)
      .where(
        and(
          eq(consultants.isActive, true),
          eq(consultants.verificationStatus, 'verified'),
          eq(consultants.publicationStatus, 'published'),
        ),
      )
      .orderBy(asc(consultants.displayOrder));

    const dossiers = await Promise.all(
      rows.map((r) => this.findConsultantDossier(r.id)),
    );
    return dossiers.filter((d): d is AdminConsultantDossierDTO => d !== null);
  }

  async findPublishedPublicConsultantDossierBySlug(slug: string) {
    const rows = await this.db
      .select({ id: consultants.id })
      .from(consultants)
      .where(
        and(
          eq(consultants.slug, slug),
          eq(consultants.isActive, true),
          eq(consultants.verificationStatus, 'verified'),
          eq(consultants.publicationStatus, 'published'),
        ),
      )
      .limit(1);
    return rows[0] ? this.findConsultantDossier(rows[0].id) : null;
  }
}
