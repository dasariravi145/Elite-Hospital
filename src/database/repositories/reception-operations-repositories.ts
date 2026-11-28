import 'server-only';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import {
  appointmentOperationalNotes,
  appointmentQueueEntries,
  appointmentRescheduleProposals,
  appointments,
  appointmentScheduleAllocations,
  appointmentStatusHistory,
  consultantScheduleExceptions,
  consultantSchedules,
  consultantSpecialities,
  consultants,
  enquiries,
  enquiryResponses,
  enquiryStatusHistory,
  hospitalClosures,
  patientChangeRequests,
  patients,
  roles,
  specialities,
  staffAccounts,
  staffRoles,
} from '@/database/schema';
import type { DrizzleQueryRunner } from './hospital-content-repositories';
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
  ConsultantEntity,
  ConsultantScheduleEntity,
  ConsultationSessionPreference,
  EnquiryCategoryCode,
  EnquiryEntity,
  EnquiryResponseChannel,
  EnquiryResponseDeliveryStatus,
  EnquiryResponseEntity,
  EnquiryStatusCode,
  EnquiryStatusHistoryEntity,
  PatientChangeRequestEntity,
  PatientChangeRequestStatus,
  PatientChangeRequestType,
  PatientContactEntity,
  RescheduleProposalEntity,
  SpecialityEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type {
  AdminPaginationParams,
  HydratedAdminAppointmentRow,
  HydratedDailyQueueRow,
  HydratedPendingChangeRequestRow,
  ReceptionOperationsRepository,
} from '@/repositories/admin-interfaces';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

function clampLimit(limit: number, max = 50): number {
  return Math.max(1, Math.min(Math.trunc(limit), max));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

export class DrizzleReceptionOperationsRepository
  implements ReceptionOperationsRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapPatientRow(row: typeof patients.$inferSelect): PatientContactEntity {
    return {
      id: row.id,
      fullName: row.fullName,
      phoneE164: row.phoneE164,
      phoneLast4: row.phoneLast4,
      email: row.email,
      preferredLanguage: row.preferredLanguage,
      isRepresentedPatient: row.isRepresentedPatient,
      representativeName: row.representativeName,
      representativeRelationship: row.representativeRelationship,
      retentionExpiresAt: row.retentionExpiresAt,
      anonymizedAt: row.anonymizedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapAppointmentRow(
    row: typeof appointments.$inferSelect,
  ): AppointmentEntity {
    return {
      id: row.id,
      referenceCode: row.referenceCode,
      patientId: row.patientId,
      specialityId: row.specialityId,
      requestedConsultantId: row.requestedConsultantId,
      assignedConsultantId: row.assignedConsultantId,
      consultationType: row.consultationType,
      requestSource: row.requestSource,
      preferredDate: row.preferredDate,
      preferredSession: row.preferredSession,
      confirmedStartAt: row.confirmedStartAt,
      confirmedEndAt: row.confirmedEndAt,
      status: row.status,
      privacyAcknowledgementId: row.privacyAcknowledgementId,
      patientFacingMessage:
        row.patientFacingMessageEn && row.patientFacingMessageTe
          ? { en: row.patientFacingMessageEn, te: row.patientFacingMessageTe }
          : null,
      preferredLanguage: row.preferredLanguage,
      receptionVerifiedBy: row.receptionVerifiedBy,
      confirmedAt: row.confirmedAt,
      cancelledAt: row.cancelledAt,
      completedAt: row.completedAt,
      retentionExpiresAt: row.retentionExpiresAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapSpecialityRow(row: typeof specialities.$inferSelect): SpecialityEntity {
    return {
      id: row.id,
      slug: row.slug as SpecialitySlug,
      name: { en: row.nameEn, te: row.nameTe },
      summary: { en: row.summaryEn, te: row.summaryTe },
      displayOrder: row.displayOrder,
      verificationStatus: row.verificationStatus,
      publicationStatus: row.publicationStatus,
      appointmentRequestEligible: row.appointmentRequestEligible,
      isActive: row.isActive,
    };
  }

  private mapConsultantRow(
    row: typeof consultants.$inferSelect,
    additionalSpecialityIds: ReadonlyArray<string> = [],
  ): ConsultantEntity {
    return {
      id: row.id,
      slug: row.slug,
      fullName: row.fullName,
      approvedTitle: row.approvedTitle,
      designation:
        row.designationEn && row.designationTe
          ? { en: row.designationEn, te: row.designationTe }
          : null,
      primarySpecialityId: row.specialityId,
      additionalSpecialityIds,
      qualifications: row.qualifications,
      consultationTypes: row.consultationTypes,
      consultationFeeMinorUnits: row.feeApproved ? row.consultationFeeMinorUnits : null,
      feeCurrency: 'INR',
      feeApproved: row.feeApproved,
      verificationStatus: row.verificationStatus,
      publicationStatus: row.publicationStatus,
      isActive: row.isActive,
      appointmentRequestEligible: row.appointmentRequestEligible,
      onlineConsultationEligible: row.onlineConsultationEligible,
      portraitAssetKey: row.portraitAssetKey,
      version: row.version,
    };
  }

  private mapAllocationRow(
    row: typeof appointmentScheduleAllocations.$inferSelect,
  ): AppointmentAllocationEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      consultantId: row.consultantId,
      allocationMode: row.allocationMode,
      slotDate: row.slotDate,
      sessionId: row.sessionId,
      confirmedStartAt: row.confirmedStartAt,
      confirmedEndAt: row.confirmedEndAt,
      allocationStatus: row.allocationStatus,
      capacityResourceRef: row.capacityResourceRef,
      approvedCapacitySnapshot: row.approvedCapacitySnapshot,
      createdAt: row.createdAt,
      releasedAt: row.releasedAt,
      version: row.version,
    };
  }

  private mapQueueEntryRow(
    row: typeof appointmentQueueEntries.$inferSelect,
  ): AppointmentQueueEntryEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      queueDateIst: row.queueDateIst,
      sessionId: row.sessionId,
      consultantId: row.consultantId,
      scopeKey: row.scopeKey,
      queueNumber: row.queueNumber,
      queueStatus: row.queueStatus,
      checkedInAt: row.checkedInAt,
      checkedInByStaffId: row.checkedInByStaffId,
      calledAt: row.calledAt,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapChangeRequestRow(
    row: typeof patientChangeRequests.$inferSelect,
  ): PatientChangeRequestEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      requestType: row.requestType,
      requestedAlternativeDate: row.requestedAlternativeDate,
      requestedAlternativeSession: row.requestedAlternativeSession,
      status: row.status,
      idempotencyKey: row.idempotencyKey,
      reviewedByStaffId: row.reviewedByStaffId,
      createdAt: row.createdAt,
      reviewedAt: row.reviewedAt,
      resolvedAt: row.resolvedAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private mapProposalRow(
    row: typeof appointmentRescheduleProposals.$inferSelect,
  ): RescheduleProposalEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      proposedConsultantId: row.proposedConsultantId,
      allocationMode: row.allocationMode,
      proposedDate: row.proposedDate,
      proposedSession: row.proposedSession,
      proposedStartAt: row.proposedStartAt,
      proposedEndAt: row.proposedEndAt,
      status: row.status,
      proposedByStaffId: row.proposedByStaffId,
      expiresAt: row.expiresAt,
      patientRespondedAt: row.patientRespondedAt,
      createdAt: row.createdAt,
      version: row.version,
    };
  }

  private mapEnquiryRow(row: typeof enquiries.$inferSelect): EnquiryEntity {
    return {
      id: row.id,
      referenceCode: row.referenceCode,
      contactName: row.contactName,
      phoneE164: row.phoneE164,
      email: row.email,
      category: row.category,
      messageBody: row.messageBody,
      preferredLanguage: row.preferredLanguage,
      privacyAcknowledgementId: row.privacyAcknowledgementId,
      status: row.status,
      assignedStaffId: row.assignedStaffId,
      retentionExpiresAt: row.retentionExpiresAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  private async hydrateAppointmentRows(
    apptRows: ReadonlyArray<typeof appointments.$inferSelect>,
  ): Promise<ReadonlyArray<HydratedAdminAppointmentRow>> {
    if (apptRows.length === 0) {
      return [];
    }

    const apptIds = apptRows.map((a) => a.id);
    const patientIds = Array.from(new Set(apptRows.map((a) => a.patientId)));
    const specIds = Array.from(new Set(apptRows.map((a) => a.specialityId)));
    const consultantIds = Array.from(
      new Set(
        apptRows
          .flatMap((a) => [a.assignedConsultantId, a.requestedConsultantId])
          .filter((v): v is string => Boolean(v)),
      ),
    );

    const [
      patientRows,
      specRows,
      consultantRows,
      changeRows,
      proposalRows,
      queueRows,
    ] = await Promise.all([
      this.db.select().from(patients).where(inArray(patients.id, patientIds)),
      this.db.select().from(specialities).where(inArray(specialities.id, specIds)),
      consultantIds.length > 0
        ? this.db
            .select()
            .from(consultants)
            .where(inArray(consultants.id, consultantIds))
        : Promise.resolve([]),
      this.db
        .select({
          appointmentId: patientChangeRequests.appointmentId,
        })
        .from(patientChangeRequests)
        .where(
          and(
            inArray(patientChangeRequests.appointmentId, apptIds),
            eq(patientChangeRequests.status, 'PENDING'),
          ),
        ),
      this.db
        .select({
          appointmentId: appointmentRescheduleProposals.appointmentId,
        })
        .from(appointmentRescheduleProposals)
        .where(
          and(
            inArray(appointmentRescheduleProposals.appointmentId, apptIds),
            eq(appointmentRescheduleProposals.status, 'PENDING_PATIENT_RESPONSE'),
          ),
        ),
      this.db
        .select()
        .from(appointmentQueueEntries)
        .where(inArray(appointmentQueueEntries.appointmentId, apptIds)),
    ]);

    const patientMap = new Map(patientRows.map((p) => [p.id, this.mapPatientRow(p)]));
    const specMap = new Map(specRows.map((s) => [s.id, this.mapSpecialityRow(s)]));
    const consultantMap = new Map(
      consultantRows.map((c) => [c.id, this.mapConsultantRow(c)]),
    );

    const changeCountMap = new Map<string, number>();
    for (const c of changeRows) {
      changeCountMap.set(
        c.appointmentId,
        (changeCountMap.get(c.appointmentId) ?? 0) + 1,
      );
    }

    const proposalCountMap = new Map<string, number>();
    for (const p of proposalRows) {
      proposalCountMap.set(
        p.appointmentId,
        (proposalCountMap.get(p.appointmentId) ?? 0) + 1,
      );
    }

    const queueMap = new Map<string, AppointmentQueueEntryEntity>();
    for (const q of queueRows) {
      const mapped = this.mapQueueEntryRow(q);
      const existing = queueMap.get(q.appointmentId);
      if (!existing || mapped.createdAt > existing.createdAt) {
        queueMap.set(q.appointmentId, mapped);
      }
    }

    return apptRows.map((row) => {
      const mapped = this.mapAppointmentRow(row);
      const consultantId =
        mapped.assignedConsultantId ?? mapped.requestedConsultantId;
      return {
        appointment: mapped,
        patient: patientMap.get(mapped.patientId) ?? null,
        speciality: specMap.get(mapped.specialityId) ?? null,
        consultant: consultantId ? consultantMap.get(consultantId) ?? null : null,
        pendingChangeRequestCount: changeCountMap.get(mapped.id) ?? 0,
        pendingRescheduleProposalCount: proposalCountMap.get(mapped.id) ?? 0,
        queueEntry: queueMap.get(mapped.id) ?? null,
      };
    });
  }

  async listAppointmentsDirectory(params: {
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
  }> {
    const conditions = [];

    if (params.status) {
      conditions.push(eq(appointments.status, params.status));
    } else if (params.statuses && params.statuses.length > 0) {
      conditions.push(inArray(appointments.status, [...params.statuses]));
    }

    if (params.requestSource) {
      conditions.push(eq(appointments.requestSource, params.requestSource));
    }
    if (params.specialityId) {
      conditions.push(eq(appointments.specialityId, params.specialityId));
    }
    if (params.assignedConsultantIdFilter) {
      conditions.push(
        eq(appointments.assignedConsultantId, params.assignedConsultantIdFilter),
      );
    } else if (params.consultantId) {
      conditions.push(
        or(
          eq(appointments.assignedConsultantId, params.consultantId),
          eq(appointments.requestedConsultantId, params.consultantId),
        ),
      );
    }

    if (params.onlyUnassigned) {
      conditions.push(isNull(appointments.assignedConsultantId));
    }
    if (params.preferredDate) {
      conditions.push(eq(appointments.preferredDate, params.preferredDate));
    }
    if (params.dateFromIst) {
      conditions.push(gte(appointments.preferredDate, params.dateFromIst));
    }
    if (params.dateToIst) {
      conditions.push(lte(appointments.preferredDate, params.dateToIst));
    }
    if (params.session) {
      conditions.push(eq(appointments.preferredSession, params.session));
    }

    if (params.onlyPendingChangeRequests) {
      const pendingCrRows = await this.db
        .select({ appointmentId: patientChangeRequests.appointmentId })
        .from(patientChangeRequests)
        .where(eq(patientChangeRequests.status, 'PENDING'))
        .limit(200);
      const pendingIds = Array.from(new Set(pendingCrRows.map((r) => r.appointmentId)));
      if (pendingIds.length === 0) {
        return { items: [], totalCount: 0 };
      }
      conditions.push(inArray(appointments.id, pendingIds));
    }

    const cleanSearch = params.search?.trim();
    if (cleanSearch) {
      const pattern = `%${cleanSearch}%`;
      const matchedPatients = await this.db
        .select({ id: patients.id })
        .from(patients)
        .where(
          or(
            ilike(patients.fullName, pattern),
            ilike(patients.phoneLast4, pattern),
          ),
        )
        .limit(100);
      const matchedPatientIds = matchedPatients.map((p) => p.id);

      conditions.push(
        matchedPatientIds.length > 0
          ? or(
              ilike(appointments.referenceCode, pattern),
              inArray(appointments.patientId, matchedPatientIds),
            )
          : ilike(appointments.referenceCode, pattern),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = clampLimit(params.pagination.limit);
    const offset = clampOffset(params.pagination.offset);

    const [countRows, rows] = await Promise.all([
      whereClause
        ? this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(appointments)
            .where(whereClause)
        : this.db.select({ count: sql<number>`count(*)::int` }).from(appointments),
      whereClause
        ? this.db
            .select()
            .from(appointments)
            .where(whereClause)
            .orderBy(desc(appointments.createdAt))
            .limit(limit)
            .offset(offset)
        : this.db
            .select()
            .from(appointments)
            .orderBy(desc(appointments.createdAt))
            .limit(limit)
            .offset(offset),
    ]);

    const items = await this.hydrateAppointmentRows(rows);
    return {
      items,
      totalCount: countRows[0]?.count ?? 0,
    };
  }

  async findAppointmentDossier(appointmentId: string) {
    const rows = await this.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, appointmentId))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }

    const appointment = this.mapAppointmentRow(row);
    const consultantId =
      appointment.assignedConsultantId ?? appointment.requestedConsultantId;

    const [
      patientRows,
      specRows,
      consultantRows,
      allocationRows,
      historyRows,
      changeRequestRows,
      proposalRows,
      noteRows,
      queueRows,
    ] = await Promise.all([
      this.db
        .select()
        .from(patients)
        .where(eq(patients.id, appointment.patientId))
        .limit(1),
      this.db
        .select()
        .from(specialities)
        .where(eq(specialities.id, appointment.specialityId))
        .limit(1),
      consultantId
        ? this.db
            .select()
            .from(consultants)
            .where(eq(consultants.id, consultantId))
            .limit(1)
        : Promise.resolve([]),
      this.db
        .select()
        .from(appointmentScheduleAllocations)
        .where(eq(appointmentScheduleAllocations.appointmentId, appointment.id))
        .orderBy(desc(appointmentScheduleAllocations.createdAt)),
      this.db
        .select()
        .from(appointmentStatusHistory)
        .where(eq(appointmentStatusHistory.appointmentId, appointment.id))
        .orderBy(desc(appointmentStatusHistory.createdAt)),
      this.db
        .select()
        .from(patientChangeRequests)
        .where(eq(patientChangeRequests.appointmentId, appointment.id))
        .orderBy(desc(patientChangeRequests.createdAt)),
      this.db
        .select()
        .from(appointmentRescheduleProposals)
        .where(eq(appointmentRescheduleProposals.appointmentId, appointment.id))
        .orderBy(desc(appointmentRescheduleProposals.createdAt)),
      this.db
        .select()
        .from(appointmentOperationalNotes)
        .where(eq(appointmentOperationalNotes.appointmentId, appointment.id))
        .orderBy(desc(appointmentOperationalNotes.createdAt))
        .limit(100),
      this.db
        .select()
        .from(appointmentQueueEntries)
        .where(eq(appointmentQueueEntries.appointmentId, appointment.id))
        .orderBy(desc(appointmentQueueEntries.createdAt))
        .limit(1),
    ]);

    const patientRow = patientRows[0];
    if (!patientRow) {
      return null;
    }

    const authorIds = Array.from(
      new Set(
        noteRows
          .map((n) => n.createdByStaffId)
          .filter((v): v is string => Boolean(v)),
      ),
    );
    const authorRows =
      authorIds.length > 0
        ? await this.db
            .select({ id: staffAccounts.id, fullName: staffAccounts.fullName })
            .from(staffAccounts)
            .where(inArray(staffAccounts.id, authorIds))
        : [];
    const authorMap = new Map(authorRows.map((s) => [s.id, s.fullName]));

    const statusHistory: AppointmentStatusHistoryEntity[] = historyRows.map((h) => ({
      id: h.id,
      appointmentId: h.appointmentId,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      actorType: h.actorType,
      actorId: h.actorId,
      reasonCode: h.reasonCode,
      patientFacingMessage:
        h.patientFacingMessageEn && h.patientFacingMessageTe
          ? { en: h.patientFacingMessageEn, te: h.patientFacingMessageTe }
          : null,
      correlationId: h.correlationId,
      createdAt: h.createdAt,
    }));

    const operationalNotes: AppointmentOperationalNoteEntity[] = noteRows.map(
      (n) => ({
        id: n.id,
        appointmentId: n.appointmentId,
        noteCategory: n.noteCategory,
        noteText: n.noteText,
        createdByStaffId: n.createdByStaffId,
        createdByStaffName: n.createdByStaffId
          ? authorMap.get(n.createdByStaffId) ?? null
          : null,
        createdAt: n.createdAt,
      }),
    );

    return {
      appointment,
      patient: this.mapPatientRow(patientRow),
      speciality: specRows[0] ? this.mapSpecialityRow(specRows[0]) : null,
      consultant: consultantRows[0]
        ? this.mapConsultantRow(consultantRows[0])
        : null,
      allocations: allocationRows.map((a) => this.mapAllocationRow(a)),
      statusHistory,
      changeRequests: changeRequestRows.map((c) => this.mapChangeRequestRow(c)),
      rescheduleProposals: proposalRows.map((p) => this.mapProposalRow(p)),
      operationalNotes,
      queueEntry: queueRows[0] ? this.mapQueueEntryRow(queueRows[0]) : null,
    };
  }

  async listCalendarWindowData(params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly specialityId?: string;
    readonly consultantId?: string;
    readonly assignedConsultantIdFilter?: string;
  }) {
    const targetConsultantId =
      params.assignedConsultantIdFilter ?? params.consultantId;

    const consultantConditions = [eq(consultants.isActive, true)];
    if (params.specialityId) {
      consultantConditions.push(eq(consultants.specialityId, params.specialityId));
    }
    if (targetConsultantId) {
      consultantConditions.push(eq(consultants.id, targetConsultantId));
    }

    const [specRows, consultantRows, closureRows] = await Promise.all([
      this.db
        .select()
        .from(specialities)
        .where(eq(specialities.isActive, true))
        .orderBy(asc(specialities.displayOrder)),
      this.db
        .select()
        .from(consultants)
        .where(and(...consultantConditions))
        .orderBy(asc(consultants.displayOrder))
        .limit(50),
      this.db
        .select()
        .from(hospitalClosures)
        .where(
          and(
            eq(hospitalClosures.isActive, true),
            eq(hospitalClosures.approvalStatus, 'approved'),
            gte(hospitalClosures.closureDate, params.dateFromIso),
            lte(hospitalClosures.closureDate, params.dateToIso),
          ),
        ),
    ]);

    const consultantIds = consultantRows.map((c) => c.id);
    if (consultantIds.length === 0) {
      return {
        consultants: [],
        specialities: specRows.map((s) => this.mapSpecialityRow(s)),
        schedules: [],
        exceptions: [],
        closures: closureRows.map((c) => ({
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
        })),
        activeAllocations: [],
        appointments: [],
        patients: [],
        queueEntries: [],
      };
    }

    const [specLinkRows, scheduleRows, exceptionRows, allocationRows] =
      await Promise.all([
        this.db
          .select()
          .from(consultantSpecialities)
          .where(inArray(consultantSpecialities.consultantId, consultantIds)),
        this.db
          .select()
          .from(consultantSchedules)
          .where(
            and(
              inArray(consultantSchedules.consultantId, consultantIds),
              eq(consultantSchedules.isActive, true),
              eq(consultantSchedules.approvalStatus, 'approved'),
            ),
          ),
        this.db
          .select()
          .from(consultantScheduleExceptions)
          .where(
            and(
              eq(consultantScheduleExceptions.isActive, true),
              eq(consultantScheduleExceptions.approvalStatus, 'approved'),
              gte(consultantScheduleExceptions.exceptionDate, params.dateFromIso),
              lte(consultantScheduleExceptions.exceptionDate, params.dateToIso),
              or(
                inArray(consultantScheduleExceptions.consultantId, consultantIds),
                isNull(consultantScheduleExceptions.consultantId),
              ),
            ),
          ),
        this.db
          .select()
          .from(appointmentScheduleAllocations)
          .where(
            and(
              eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
              inArray(appointmentScheduleAllocations.consultantId, consultantIds),
              gte(appointmentScheduleAllocations.slotDate, params.dateFromIso),
              lte(appointmentScheduleAllocations.slotDate, params.dateToIso),
            ),
          )
          .limit(400),
      ]);

    const apptIds = Array.from(new Set(allocationRows.map((a) => a.appointmentId)));
    const [apptRows, queueRows] =
      apptIds.length > 0
        ? await Promise.all([
            this.db
              .select()
              .from(appointments)
              .where(inArray(appointments.id, apptIds)),
            this.db
              .select()
              .from(appointmentQueueEntries)
              .where(inArray(appointmentQueueEntries.appointmentId, apptIds)),
          ])
        : [[], []];

    const patientIds = Array.from(new Set(apptRows.map((a) => a.patientId)));
    const patientRows =
      patientIds.length > 0
        ? await this.db
            .select()
            .from(patients)
            .where(inArray(patients.id, patientIds))
        : [];

    const extraSpecMap = new Map<string, string[]>();
    for (const link of specLinkRows) {
      const list = extraSpecMap.get(link.consultantId) ?? [];
      list.push(link.specialityId);
      extraSpecMap.set(link.consultantId, list);
    }

    return {
      consultants: consultantRows.map((c) =>
        this.mapConsultantRow(
          c,
          (extraSpecMap.get(c.id) ?? []).filter((sid) => sid !== c.specialityId),
        ),
      ),
      specialities: specRows.map((s) => this.mapSpecialityRow(s)),
      schedules: scheduleRows.map((row) => ({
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
      })),
      exceptions: exceptionRows.map((row) => ({
        id: row.id,
        consultantId: row.consultantId,
        exceptionDate: row.exceptionDate,
        exceptionType: row.exceptionType,
        sessionScope:
          row.sessionScope === 'morning'
            ? ('morning' as const)
            : row.sessionScope === 'evening'
              ? ('evening' as const)
              : ('all' as const),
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
      })),
      closures: closureRows.map((c) => ({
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
      })),
      activeAllocations: allocationRows.map((a) => this.mapAllocationRow(a)),
      appointments: apptRows.map((a) => this.mapAppointmentRow(a)),
      patients: patientRows.map((p) => this.mapPatientRow(p)),
      queueEntries: queueRows.map((q) => this.mapQueueEntryRow(q)),
    };
  }

  async listPendingChangeRequests(params: {
    readonly requestType?: PatientChangeRequestType;
    readonly status?: PatientChangeRequestStatus;
    readonly assignedConsultantIdFilter?: string;
    readonly pagination: AdminPaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<HydratedPendingChangeRequestRow>;
    readonly totalCount: number;
  }> {
    const conditions = [];
    if (params.requestType) {
      conditions.push(eq(patientChangeRequests.requestType, params.requestType));
    }
    if (params.status) {
      conditions.push(eq(patientChangeRequests.status, params.status));
    }
    if (params.assignedConsultantIdFilter) {
      const scopedAppts = await this.db
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          eq(appointments.assignedConsultantId, params.assignedConsultantIdFilter),
        )
        .limit(250);
      const ids = scopedAppts.map((a) => a.id);
      if (ids.length === 0) {
        return { items: [], totalCount: 0 };
      }
      conditions.push(inArray(patientChangeRequests.appointmentId, ids));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = clampLimit(params.pagination.limit);
    const offset = clampOffset(params.pagination.offset);

    const [countRows, rows] = await Promise.all([
      whereClause
        ? this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(patientChangeRequests)
            .where(whereClause)
        : this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(patientChangeRequests),
      whereClause
        ? this.db
            .select()
            .from(patientChangeRequests)
            .where(whereClause)
            .orderBy(desc(patientChangeRequests.createdAt))
            .limit(limit)
            .offset(offset)
        : this.db
            .select()
            .from(patientChangeRequests)
            .orderBy(desc(patientChangeRequests.createdAt))
            .limit(limit)
            .offset(offset),
    ]);

    if (rows.length === 0) {
      return { items: [], totalCount: countRows[0]?.count ?? 0 };
    }

    const apptIds = Array.from(new Set(rows.map((r) => r.appointmentId)));
    const [apptRows, allocRows] = await Promise.all([
      this.db
        .select()
        .from(appointments)
        .where(inArray(appointments.id, apptIds)),
      this.db
        .select()
        .from(appointmentScheduleAllocations)
        .where(
          and(
            inArray(appointmentScheduleAllocations.appointmentId, apptIds),
            eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
          ),
        ),
    ]);

    const hydratedAppts = await this.hydrateAppointmentRows(apptRows);
    const apptHydratedMap = new Map(
      hydratedAppts.map((h) => [h.appointment.id, h]),
    );
    const allocMap = new Map(
      allocRows.map((a) => [a.appointmentId, this.mapAllocationRow(a)]),
    );

    const items: HydratedPendingChangeRequestRow[] = [];
    for (const row of rows) {
      const hydrated = apptHydratedMap.get(row.appointmentId);
      if (!hydrated) continue;
      items.push({
        changeRequest: this.mapChangeRequestRow(row),
        appointment: hydrated.appointment,
        patient: hydrated.patient,
        speciality: hydrated.speciality,
        consultant: hydrated.consultant,
        activeAllocation: allocMap.get(row.appointmentId) ?? null,
      });
    }

    return {
      items,
      totalCount: countRows[0]?.count ?? 0,
    };
  }

  async findChangeRequestById(
    changeRequestId: string,
  ): Promise<PatientChangeRequestEntity | null> {
    const rows = await this.db
      .select()
      .from(patientChangeRequests)
      .where(eq(patientChangeRequests.id, changeRequestId))
      .limit(1);
    return rows[0] ? this.mapChangeRequestRow(rows[0]) : null;
  }

  async updateChangeRequestReview(input: {
    readonly changeRequestId: string;
    readonly expectedVersion: number;
    readonly nextStatus: 'APPROVED' | 'DECLINED';
    readonly reviewedByStaffId: string;
    readonly reviewedAt: Date;
  }): Promise<PatientChangeRequestEntity> {
    const rows = await this.db
      .update(patientChangeRequests)
      .set({
        status: input.nextStatus,
        reviewedByStaffId: input.reviewedByStaffId,
        reviewedAt: input.reviewedAt,
        resolvedAt: input.reviewedAt,
        updatedAt: input.reviewedAt,
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(patientChangeRequests.id, input.changeRequestId),
          eq(patientChangeRequests.version, input.expectedVersion),
          eq(patientChangeRequests.status, 'PENDING'),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Change request ${input.changeRequestId} version mismatch or already resolved.`,
      });
    }
    return this.mapChangeRequestRow(rows[0]);
  }

  async createRescheduleProposal(input: {
    readonly appointmentId: string;
    readonly proposedConsultantId: string;
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly proposedDate: string;
    readonly proposedSession: 'morning' | 'evening';
    readonly proposedStartAt: Date;
    readonly proposedEndAt: Date;
    readonly proposedByStaffId: string;
    readonly expiresAt: Date;
  }): Promise<RescheduleProposalEntity> {
    const rows = await this.db
      .insert(appointmentRescheduleProposals)
      .values({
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
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create reschedule proposal.',
      });
    }
    return this.mapProposalRow(rows[0]);
  }

  async supersedePendingProposalsForAppointment(
    appointmentId: string,
  ): Promise<number> {
    const rows = await this.db
      .update(appointmentRescheduleProposals)
      .set({
        status: 'SUPERSEDED',
        version: sql`${appointmentRescheduleProposals.version} + 1`,
      })
      .where(
        and(
          eq(appointmentRescheduleProposals.appointmentId, appointmentId),
          eq(
            appointmentRescheduleProposals.status,
            'PENDING_PATIENT_RESPONSE',
          ),
        ),
      )
      .returning({ id: appointmentRescheduleProposals.id });
    return rows.length;
  }

  async withdrawRescheduleProposal(input: {
    readonly proposalId: string;
    readonly expectedVersion: number;
  }): Promise<RescheduleProposalEntity> {
    const rows = await this.db
      .update(appointmentRescheduleProposals)
      .set({
        status: 'SUPERSEDED',
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(appointmentRescheduleProposals.id, input.proposalId),
          eq(appointmentRescheduleProposals.version, input.expectedVersion),
          eq(
            appointmentRescheduleProposals.status,
            'PENDING_PATIENT_RESPONSE',
          ),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Reschedule proposal ${input.proposalId} could not be withdrawn or was modified concurrently.`,
      });
    }
    return this.mapProposalRow(rows[0]);
  }

  async appendOperationalNote(input: {
    readonly appointmentId: string;
    readonly noteCategory: AppointmentOperationalNoteCategory;
    readonly noteText: string;
    readonly createdByStaffId: string;
    readonly createdAt: Date;
  }): Promise<AppointmentOperationalNoteEntity> {
    const [inserted] = await this.db
      .insert(appointmentOperationalNotes)
      .values({
        appointmentId: input.appointmentId,
        noteCategory: input.noteCategory,
        noteText: input.noteText,
        createdByStaffId: input.createdByStaffId,
        createdAt: input.createdAt,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to store operational note.',
      });
    }

    const staffRows = await this.db
      .select({ fullName: staffAccounts.fullName })
      .from(staffAccounts)
      .where(eq(staffAccounts.id, input.createdByStaffId))
      .limit(1);

    return {
      id: inserted.id,
      appointmentId: inserted.appointmentId,
      noteCategory: inserted.noteCategory,
      noteText: inserted.noteText,
      createdByStaffId: inserted.createdByStaffId,
      createdByStaffName: staffRows[0]?.fullName ?? null,
      createdAt: inserted.createdAt,
    };
  }

  async updatePatientContactWithOptimisticLock(input: {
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
  }): Promise<PatientContactEntity> {
    const rows = await this.db
      .update(patients)
      .set({
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.phoneE164 !== undefined ? { phoneE164: input.phoneE164 } : {}),
        ...(input.phoneLast4 !== undefined ? { phoneLast4: input.phoneLast4 } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.preferredLanguage !== undefined
          ? { preferredLanguage: input.preferredLanguage }
          : {}),
        ...(input.isRepresentedPatient !== undefined
          ? { isRepresentedPatient: input.isRepresentedPatient }
          : {}),
        ...(input.representativeName !== undefined
          ? { representativeName: input.representativeName }
          : {}),
        ...(input.representativeRelationship !== undefined
          ? { representativeRelationship: input.representativeRelationship }
          : {}),
      })
      .where(
        and(
          eq(patients.id, input.patientId),
          eq(patients.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Patient contact ${input.patientId} version mismatch.`,
      });
    }
    return this.mapPatientRow(rows[0]);
  }

  async findQueueEntryByAppointmentId(
    appointmentId: string,
  ): Promise<AppointmentQueueEntryEntity | null> {
    const rows = await this.db
      .select()
      .from(appointmentQueueEntries)
      .where(eq(appointmentQueueEntries.appointmentId, appointmentId))
      .orderBy(desc(appointmentQueueEntries.createdAt))
      .limit(1);
    return rows[0] ? this.mapQueueEntryRow(rows[0]) : null;
  }

  async listDailyQueueWorkspace(params: {
    readonly queueDateIst: string;
    readonly sessionId?: 'morning' | 'evening';
    readonly consultantId?: string;
    readonly assignedConsultantIdFilter?: string;
    readonly queueStatus?: AppointmentQueueStatus;
  }): Promise<{
    readonly queueRows: ReadonlyArray<HydratedDailyQueueRow>;
    readonly awaitingCheckIn: ReadonlyArray<HydratedAdminAppointmentRow>;
  }> {
    const effectiveConsultantId =
      params.assignedConsultantIdFilter ?? params.consultantId;

    const queueConditions = [eq(appointmentQueueEntries.queueDateIst, params.queueDateIst)];
    if (params.sessionId) {
      queueConditions.push(eq(appointmentQueueEntries.sessionId, params.sessionId));
    }
    if (effectiveConsultantId) {
      queueConditions.push(eq(appointmentQueueEntries.consultantId, effectiveConsultantId));
    }
    if (params.queueStatus) {
      queueConditions.push(eq(appointmentQueueEntries.queueStatus, params.queueStatus));
    }

    const allocConditions = [
      eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
      eq(appointmentScheduleAllocations.slotDate, params.queueDateIst),
    ];
    if (params.sessionId) {
      allocConditions.push(eq(appointmentScheduleAllocations.sessionId, params.sessionId));
    }
    if (effectiveConsultantId) {
      allocConditions.push(
        eq(appointmentScheduleAllocations.consultantId, effectiveConsultantId),
      );
    }

    const [rawQueueRows, todayAllocRows] = await Promise.all([
      this.db
        .select()
        .from(appointmentQueueEntries)
        .where(and(...queueConditions))
        .orderBy(asc(appointmentQueueEntries.queueNumber))
        .limit(200),
      this.db
        .select()
        .from(appointmentScheduleAllocations)
        .where(and(...allocConditions))
        .orderBy(asc(appointmentScheduleAllocations.confirmedStartAt))
        .limit(200),
    ]);

    const queueApptIds = Array.from(new Set(rawQueueRows.map((q) => q.appointmentId)));
    const allocApptIds = Array.from(new Set(todayAllocRows.map((a) => a.appointmentId)));
    const combinedIds = Array.from(new Set([...queueApptIds, ...allocApptIds]));

    if (combinedIds.length === 0) {
      return { queueRows: [], awaitingCheckIn: [] };
    }

    const apptRows = await this.db
      .select()
      .from(appointments)
      .where(inArray(appointments.id, combinedIds));

    const hydrated = await this.hydrateAppointmentRows(apptRows);
    const hydratedMap = new Map(hydrated.map((h) => [h.appointment.id, h]));

    const queueRows: HydratedDailyQueueRow[] = [];
    for (const q of rawQueueRows) {
      const h = hydratedMap.get(q.appointmentId);
      if (!h) continue;
      queueRows.push({
        queueEntry: this.mapQueueEntryRow(q),
        appointment: h.appointment,
        patient: h.patient,
        speciality: h.speciality,
        consultant: h.consultant,
      });
    }

    const awaitingCheckIn = hydrated.filter(
      (h) => h.appointment.status === 'CONFIRMED',
    );

    return { queueRows, awaitingCheckIn };
  }

  async checkInToDailyQueue(input: {
    readonly appointmentId: string;
    readonly queueDateIst: string;
    readonly sessionId: 'morning' | 'evening';
    readonly consultantId: string | null;
    readonly scopeKey: string;
    readonly checkedInByStaffId: string;
    readonly checkedInAt: Date;
  }): Promise<AppointmentQueueEntryEntity> {
    const maxRows = await this.db
      .select({
        maxNumber: sql<number>`coalesce(max(${appointmentQueueEntries.queueNumber}), 0)::int`,
      })
      .from(appointmentQueueEntries)
      .where(
        and(
          eq(appointmentQueueEntries.queueDateIst, input.queueDateIst),
          eq(appointmentQueueEntries.scopeKey, input.scopeKey),
        ),
      );

    const nextQueueNumber = (maxRows[0]?.maxNumber ?? 0) + 1;

    try {
      const inserted = await this.db
        .insert(appointmentQueueEntries)
        .values({
          appointmentId: input.appointmentId,
          queueDateIst: input.queueDateIst,
          sessionId: input.sessionId,
          consultantId: input.consultantId,
          scopeKey: input.scopeKey,
          queueNumber: nextQueueNumber,
          queueStatus: 'CHECKED_IN',
          checkedInAt: input.checkedInAt,
          checkedInByStaffId: input.checkedInByStaffId,
          createdAt: input.checkedInAt,
          updatedAt: input.checkedInAt,
        })
        .returning();

      if (!inserted[0]) {
        throw new DomainError({
          code: 'INTERNAL_ERROR',
          internalMessage: 'Failed to allocate OPD consultation queue number.',
        });
      }
      return this.mapQueueEntryRow(inserted[0]);
    } catch (err) {
      if (err instanceof DomainError) {
        throw err;
      }
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Queue number allocation conflicted with concurrent check-in.',
        cause: err,
      });
    }
  }

  async updateQueueEntryStatus(input: {
    readonly queueEntryId: string;
    readonly expectedVersion: number;
    readonly nextStatus: AppointmentQueueStatus;
    readonly calledAt?: Date | null;
    readonly completedAt?: Date | null;
  }): Promise<AppointmentQueueEntryEntity> {
    const rows = await this.db
      .update(appointmentQueueEntries)
      .set({
        queueStatus: input.nextStatus,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.calledAt !== undefined ? { calledAt: input.calledAt } : {}),
        ...(input.completedAt !== undefined
          ? { completedAt: input.completedAt }
          : {}),
      })
      .where(
        and(
          eq(appointmentQueueEntries.id, input.queueEntryId),
          eq(appointmentQueueEntries.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Queue entry ${input.queueEntryId} modified concurrently.`,
      });
    }
    return this.mapQueueEntryRow(rows[0]);
  }

  async listEnquiriesDirectory(params: {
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
  }> {
    const conditions = [];
    if (params.status) {
      conditions.push(eq(enquiries.status, params.status));
    }
    if (params.category) {
      conditions.push(eq(enquiries.category, params.category));
    }
    if (params.assignedStaffId) {
      conditions.push(eq(enquiries.assignedStaffId, params.assignedStaffId));
    }
    const cleanSearch = params.search?.trim();
    if (cleanSearch) {
      const pattern = `%${cleanSearch}%`;
      conditions.push(
        or(
          ilike(enquiries.referenceCode, pattern),
          ilike(enquiries.contactName, pattern),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = clampLimit(params.pagination.limit);
    const offset = clampOffset(params.pagination.offset);

    const [countRows, rows] = await Promise.all([
      whereClause
        ? this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(enquiries)
            .where(whereClause)
        : this.db.select({ count: sql<number>`count(*)::int` }).from(enquiries),
      whereClause
        ? this.db
            .select()
            .from(enquiries)
            .where(whereClause)
            .orderBy(desc(enquiries.createdAt))
            .limit(limit)
            .offset(offset)
        : this.db
            .select()
            .from(enquiries)
            .orderBy(desc(enquiries.createdAt))
            .limit(limit)
            .offset(offset),
    ]);

    const staffIds = Array.from(
      new Set(
        rows.map((r) => r.assignedStaffId).filter((v): v is string => Boolean(v)),
      ),
    );
    const staffRows =
      staffIds.length > 0
        ? await this.db
            .select({ id: staffAccounts.id, fullName: staffAccounts.fullName })
            .from(staffAccounts)
            .where(inArray(staffAccounts.id, staffIds))
        : [];
    const staffMap = new Map(staffRows.map((s) => [s.id, s.fullName]));

    return {
      items: rows.map((row) => ({
        enquiry: this.mapEnquiryRow(row),
        assignedStaffName: row.assignedStaffId
          ? staffMap.get(row.assignedStaffId) ?? null
          : null,
      })),
      totalCount: countRows[0]?.count ?? 0,
    };
  }

  async findEnquiryDossier(enquiryId: string) {
    const rows = await this.db
      .select()
      .from(enquiries)
      .where(eq(enquiries.id, enquiryId))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }

    const [historyRows, responseRows] = await Promise.all([
      this.db
        .select()
        .from(enquiryStatusHistory)
        .where(eq(enquiryStatusHistory.enquiryId, enquiryId))
        .orderBy(desc(enquiryStatusHistory.createdAt)),
      this.db
        .select()
        .from(enquiryResponses)
        .where(eq(enquiryResponses.enquiryId, enquiryId))
        .orderBy(desc(enquiryResponses.createdAt))
        .limit(100),
    ]);

    const staffIds = Array.from(
      new Set(
        [
          row.assignedStaffId,
          ...responseRows.map((r) => r.recordedByStaffId),
        ].filter((v): v is string => Boolean(v)),
      ),
    );
    const staffRows =
      staffIds.length > 0
        ? await this.db
            .select({ id: staffAccounts.id, fullName: staffAccounts.fullName })
            .from(staffAccounts)
            .where(inArray(staffAccounts.id, staffIds))
        : [];
    const staffMap = new Map(staffRows.map((s) => [s.id, s.fullName]));

    const statusHistory: EnquiryStatusHistoryEntity[] = historyRows.map((h) => ({
      id: h.id,
      enquiryId: h.enquiryId,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      actorType: h.actorType,
      actorId: h.actorId,
      reasonCode: h.reasonCode,
      correlationId: h.correlationId,
      createdAt: h.createdAt,
    }));

    const responses: EnquiryResponseEntity[] = responseRows.map((r) => ({
      id: r.id,
      enquiryId: r.enquiryId,
      responseChannel: r.responseChannel,
      responseSummary: r.responseSummary,
      deliveryStatus: r.deliveryStatus,
      recordedByStaffId: r.recordedByStaffId,
      recordedByStaffName: r.recordedByStaffId
        ? staffMap.get(r.recordedByStaffId) ?? null
        : null,
      createdAt: r.createdAt,
    }));

    return {
      enquiry: this.mapEnquiryRow(row),
      assignedStaffName: row.assignedStaffId
        ? staffMap.get(row.assignedStaffId) ?? null
        : null,
      statusHistory,
      responses,
    };
  }

  async appendEnquiryResponse(input: {
    readonly enquiryId: string;
    readonly responseChannel: EnquiryResponseChannel;
    readonly responseSummary: string;
    readonly deliveryStatus: EnquiryResponseDeliveryStatus;
    readonly recordedByStaffId: string;
    readonly createdAt: Date;
  }): Promise<EnquiryResponseEntity> {
    const [inserted] = await this.db
      .insert(enquiryResponses)
      .values({
        enquiryId: input.enquiryId,
        responseChannel: input.responseChannel,
        responseSummary: input.responseSummary,
        deliveryStatus: input.deliveryStatus,
        recordedByStaffId: input.recordedByStaffId,
        createdAt: input.createdAt,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to store enquiry response.',
      });
    }

    const staffRows = await this.db
      .select({ fullName: staffAccounts.fullName })
      .from(staffAccounts)
      .where(eq(staffAccounts.id, input.recordedByStaffId))
      .limit(1);

    return {
      id: inserted.id,
      enquiryId: inserted.enquiryId,
      responseChannel: inserted.responseChannel,
      responseSummary: inserted.responseSummary,
      deliveryStatus: inserted.deliveryStatus,
      recordedByStaffId: inserted.recordedByStaffId,
      recordedByStaffName: staffRows[0]?.fullName ?? null,
      createdAt: inserted.createdAt,
    };
  }

  async listOperationalSpecialities(): Promise<ReadonlyArray<SpecialityEntity>> {
    const rows = await this.db
      .select()
      .from(specialities)
      .where(eq(specialities.isActive, true))
      .orderBy(asc(specialities.displayOrder))
      .limit(50);
    return rows.map((r) => this.mapSpecialityRow(r));
  }

  async listOperationalConsultants(): Promise<ReadonlyArray<ConsultantEntity>> {
    const [consultantRows, linkRows] = await Promise.all([
      this.db
        .select()
        .from(consultants)
        .where(eq(consultants.isActive, true))
        .orderBy(asc(consultants.displayOrder))
        .limit(100),
      this.db.select().from(consultantSpecialities),
    ]);
    const extraMap = new Map<string, string[]>();
    for (const link of linkRows) {
      const list = extraMap.get(link.consultantId) ?? [];
      list.push(link.specialityId);
      extraMap.set(link.consultantId, list);
    }
    return consultantRows.map((c) =>
      this.mapConsultantRow(
        c,
        (extraMap.get(c.id) ?? []).filter((sid) => sid !== c.specialityId),
      ),
    );
  }

  async listAssignableStaffAccounts() {
    const [accounts, assignmentRows, roleRows] = await Promise.all([
      this.db
        .select({ id: staffAccounts.id, fullName: staffAccounts.fullName })
        .from(staffAccounts)
        .where(eq(staffAccounts.accountStatus, 'ACTIVE'))
        .limit(100),
      this.db
        .select({ staffId: staffRoles.staffId, roleId: staffRoles.roleId })
        .from(staffRoles)
        .where(isNull(staffRoles.revokedAt)),
      this.db.select({ id: roles.id, code: roles.code }).from(roles),
    ]);

    const roleCodeMap = new Map(roleRows.map((r) => [r.id, r.code]));
    const rolesByStaff = new Map<string, string[]>();
    for (const a of assignmentRows) {
      const code = roleCodeMap.get(a.roleId);
      if (!code) continue;
      const list = rolesByStaff.get(a.staffId) ?? [];
      list.push(code);
      rolesByStaff.set(a.staffId, list);
    }

    return accounts.map((acc) => ({
      id: acc.id,
      fullName: acc.fullName,
      roleCodes: rolesByStaff.get(acc.id) ?? [],
    }));
  }

  async getAppointmentOperationalReport(params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly generatedAt: Date;
  }): Promise<AppointmentOperationalReportDTO> {
    const [apptRows, specRows, consultantRows, changeRows, enquiryRows] =
      await Promise.all([
        this.db
          .select({
            status: appointments.status,
            requestSource: appointments.requestSource,
            specialityId: appointments.specialityId,
            assignedConsultantId: appointments.assignedConsultantId,
          })
          .from(appointments)
          .where(
            and(
              gte(appointments.preferredDate, params.dateFromIso),
              lte(appointments.preferredDate, params.dateToIso),
            ),
          ),
        this.db.select().from(specialities),
        this.db
          .select({
            id: consultants.id,
            fullName: consultants.fullName,
            approvedTitle: consultants.approvedTitle,
          })
          .from(consultants),
        this.db
          .select({ status: patientChangeRequests.status })
          .from(patientChangeRequests)
          .where(
            sql`(${patientChangeRequests.createdAt} AT TIME ZONE ${HOSPITAL_CONFIG.timezone})::date BETWEEN ${params.dateFromIso}::date AND ${params.dateToIso}::date`,
          ),
        this.db
          .select({ status: enquiries.status })
          .from(enquiries)
          .where(
            sql`(${enquiries.createdAt} AT TIME ZONE ${HOSPITAL_CONFIG.timezone})::date BETWEEN ${params.dateFromIso}::date AND ${params.dateToIso}::date`,
          ),
      ]);

    const statusCounts = new Map<AppointmentLifecycleStatus, number>();
    const sourceCounts = new Map<AppointmentRequestSource, number>();
    const specStats = new Map<
      string,
      {
        total: number;
        confirmedOrProgressed: number;
        completed: number;
        cancelled: number;
        noShow: number;
      }
    >();
    const consultantStats = new Map<
      string,
      { assignedTotal: number; completed: number; noShow: number }
    >();

    for (const row of apptRows) {
      statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1);
      sourceCounts.set(
        row.requestSource,
        (sourceCounts.get(row.requestSource) ?? 0) + 1,
      );

      const sStat = specStats.get(row.specialityId) ?? {
        total: 0,
        confirmedOrProgressed: 0,
        completed: 0,
        cancelled: 0,
        noShow: 0,
      };
      sStat.total += 1;
      if (
        row.status === 'CONFIRMED' ||
        row.status === 'CHECKED_IN' ||
        row.status === 'COMPLETED' ||
        row.status === 'NO_SHOW'
      ) {
        sStat.confirmedOrProgressed += 1;
      }
      if (row.status === 'COMPLETED') sStat.completed += 1;
      if (row.status === 'CANCELLED') sStat.cancelled += 1;
      if (row.status === 'NO_SHOW') sStat.noShow += 1;
      specStats.set(row.specialityId, sStat);

      if (row.assignedConsultantId) {
        const cStat = consultantStats.get(row.assignedConsultantId) ?? {
          assignedTotal: 0,
          completed: 0,
          noShow: 0,
        };
        cStat.assignedTotal += 1;
        if (row.status === 'COMPLETED') cStat.completed += 1;
        if (row.status === 'NO_SHOW') cStat.noShow += 1;
        consultantStats.set(row.assignedConsultantId, cStat);
      }
    }

    const specMap = new Map(specRows.map((s) => [s.id, this.mapSpecialityRow(s)]));
    const consultantMap = new Map(
      consultantRows.map((c) => [
        c.id,
        c.approvedTitle ? `${c.approvedTitle} ${c.fullName}` : c.fullName,
      ]),
    );

    const changePending = changeRows.filter((c) => c.status === 'PENDING').length;
    const changeApproved = changeRows.filter((c) => c.status === 'APPROVED').length;
    const changeDeclined = changeRows.filter((c) => c.status === 'DECLINED').length;

    const enquiryOpen = enquiryRows.filter(
      (e) => e.status === 'RECEIVED' || e.status === 'UNDER_REVIEW',
    ).length;
    const enquiryResponded = enquiryRows.filter(
      (e) => e.status === 'RESPONDED',
    ).length;
    const enquiryClosed = enquiryRows.filter((e) => e.status === 'CLOSED').length;
    const enquirySpam = enquiryRows.filter((e) => e.status === 'SPAM').length;

    return {
      state: 'available',
      timezone: 'Asia/Kolkata',
      dateFromIso: params.dateFromIso,
      dateToIso: params.dateToIso,
      generatedAtIso: params.generatedAt.toISOString(),
      totals: {
        totalRequests: apptRows.length,
        confirmed: statusCounts.get('CONFIRMED') ?? 0,
        checkedIn: statusCounts.get('CHECKED_IN') ?? 0,
        completed: statusCounts.get('COMPLETED') ?? 0,
        cancelled: statusCounts.get('CANCELLED') ?? 0,
        declined: statusCounts.get('DECLINED') ?? 0,
        noShow: statusCounts.get('NO_SHOW') ?? 0,
        expired: statusCounts.get('EXPIRED') ?? 0,
        pendingReview:
          (statusCounts.get('REQUESTED') ?? 0) +
          (statusCounts.get('UNDER_REVIEW') ?? 0),
        rescheduleProposed: statusCounts.get('RESCHEDULE_PROPOSED') ?? 0,
      },
      byStatus: Array.from(statusCounts.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      bySource: Array.from(sourceCounts.entries()).map(([source, count]) => ({
        source,
        count,
      })),
      bySpeciality: Array.from(specStats.entries()).map(([specialityId, stat]) => ({
        specialityId,
        specialityName: specMap.get(specialityId)?.name ?? null,
        ...stat,
      })),
      byConsultant: Array.from(consultantStats.entries()).map(
        ([consultantId, stat]) => ({
          consultantId,
          consultantName: consultantMap.get(consultantId) ?? consultantId,
          ...stat,
        }),
      ),
      changeRequestsSummary: {
        pending: changePending,
        approved: changeApproved,
        declined: changeDeclined,
      },
      enquiriesSummary: {
        total: enquiryRows.length,
        open: enquiryOpen,
        responded: enquiryResponded,
        closed: enquiryClosed,
        spam: enquirySpam,
      },
    };
  }
}
