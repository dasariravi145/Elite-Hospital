import 'server-only';
import { and, asc, eq, isNull, or } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { DrizzleSchema } from '@/database/adapters/types';
import {
  consultantSchedules,
  consultantScheduleExceptions,
  consultantSpecialities,
  consultants,
  hospitalClosures,
  hospitalSettings,
  specialities,
} from '@/database/schema';
import type {
  ConsultantEntity,
  ConsultantScheduleEntity,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  ScheduleExceptionEntity,
  SpecialityEntity,
} from '@/domain/appointments/types';
import type {
  ConsultantRepository,
  ConsultantScheduleRepository,
  HospitalClosureRepository,
  HospitalSettingsRepository,
  PaginationParams,
  ScheduleExceptionRepository,
  SpecialityRepository,
} from '@/repositories/interfaces';
import type { SpecialitySlug } from '@/types/hospital';

export type DrizzleQueryRunner = PgDatabase<PgQueryResultHKT, DrizzleSchema>;

function clampLimit(limit: number): number {
  return Math.max(1, Math.min(Math.trunc(limit), 100));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

export class DrizzleHospitalSettingsRepository implements HospitalSettingsRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async getByHospitalKey(hospitalKey: string): Promise<HospitalSettingsRecord | null> {
    const rows = await this.db
      .select({
        id: hospitalSettings.id,
        hospitalKey: hospitalSettings.hospitalKey,
        hospitalName: hospitalSettings.hospitalName,
        teluguName: hospitalSettings.teluguName,
        taglineEn: hospitalSettings.taglineEn,
        taglineTe: hospitalSettings.taglineTe,
        approvedAddressEn: hospitalSettings.approvedAddressEn,
        approvedAddressTe: hospitalSettings.approvedAddressTe,
        generalTelephoneDisplay: hospitalSettings.generalTelephoneDisplay,
        generalTelephoneE164: hospitalSettings.generalTelephoneE164,
        schedulingTimezone: hospitalSettings.schedulingTimezone,
        generalOpeningInfoEn: hospitalSettings.generalOpeningInfoEn,
        generalOpeningInfoTe: hospitalSettings.generalOpeningInfoTe,
        generalOpdInfoEn: hospitalSettings.generalOpdInfoEn,
        generalOpdInfoTe: hospitalSettings.generalOpdInfoTe,
        appointmentRequestsEnabled: hospitalSettings.appointmentRequestsEnabled,
        onlineConsultationEnabled: hospitalSettings.onlineConsultationEnabled,
        emergencyDepartment24hVerified: hospitalSettings.emergencyDepartment24hVerified,
        bookingWindowDays: hospitalSettings.bookingWindowDays,
        bookingConfiguration: hospitalSettings.bookingConfiguration,
        verificationStatus: hospitalSettings.verificationStatus,
        updatedAt: hospitalSettings.updatedAt,
        version: hospitalSettings.version,
      })
      .from(hospitalSettings)
      .where(eq(hospitalSettings.hospitalKey, hospitalKey))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      hospitalKey: row.hospitalKey,
      hospitalName: row.hospitalName,
      teluguName: row.teluguName,
      tagline: { en: row.taglineEn, te: row.taglineTe },
      approvedAddress: { en: row.approvedAddressEn, te: row.approvedAddressTe },
      generalTelephoneDisplay: row.generalTelephoneDisplay,
      generalTelephoneE164: row.generalTelephoneE164,
      schedulingTimezone: 'Asia/Kolkata',
      generalOpeningInfo: {
        en: row.generalOpeningInfoEn,
        te: row.generalOpeningInfoTe,
      },
      generalOpdInfo: { en: row.generalOpdInfoEn, te: row.generalOpdInfoTe },
      appointmentRequestsEnabled: row.appointmentRequestsEnabled,
      onlineConsultationEnabled: row.onlineConsultationEnabled,
      emergencyDepartment24hVerified: row.emergencyDepartment24hVerified,
      bookingWindowDays: row.bookingWindowDays,
      bookingConfiguration: row.bookingConfiguration,
      verificationStatus: row.verificationStatus,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }
}

export class DrizzleSpecialityRepository implements SpecialityRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: {
    id: string;
    slug: string;
    nameEn: string;
    nameTe: string;
    summaryEn: string;
    summaryTe: string;
    displayOrder: number;
    verificationStatus: 'provisional' | 'verified' | 'pending_review';
    publicationStatus: 'unpublished' | 'published' | 'archived';
    appointmentRequestEligible: boolean;
    isActive: boolean;
  }): SpecialityEntity {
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

  async findById(id: string): Promise<SpecialityEntity | null> {
    const rows = await this.db
      .select({
        id: specialities.id,
        slug: specialities.slug,
        nameEn: specialities.nameEn,
        nameTe: specialities.nameTe,
        summaryEn: specialities.summaryEn,
        summaryTe: specialities.summaryTe,
        displayOrder: specialities.displayOrder,
        verificationStatus: specialities.verificationStatus,
        publicationStatus: specialities.publicationStatus,
        appointmentRequestEligible: specialities.appointmentRequestEligible,
        isActive: specialities.isActive,
      })
      .from(specialities)
      .where(eq(specialities.id, id))
      .limit(1);

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findBySlug(slug: SpecialitySlug): Promise<SpecialityEntity | null> {
    const rows = await this.db
      .select({
        id: specialities.id,
        slug: specialities.slug,
        nameEn: specialities.nameEn,
        nameTe: specialities.nameTe,
        summaryEn: specialities.summaryEn,
        summaryTe: specialities.summaryTe,
        displayOrder: specialities.displayOrder,
        verificationStatus: specialities.verificationStatus,
        publicationStatus: specialities.publicationStatus,
        appointmentRequestEligible: specialities.appointmentRequestEligible,
        isActive: specialities.isActive,
      })
      .from(specialities)
      .where(eq(specialities.slug, slug))
      .limit(1);

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async listPublicActive(): Promise<ReadonlyArray<SpecialityEntity>> {
    const rows = await this.db
      .select({
        id: specialities.id,
        slug: specialities.slug,
        nameEn: specialities.nameEn,
        nameTe: specialities.nameTe,
        summaryEn: specialities.summaryEn,
        summaryTe: specialities.summaryTe,
        displayOrder: specialities.displayOrder,
        verificationStatus: specialities.verificationStatus,
        publicationStatus: specialities.publicationStatus,
        appointmentRequestEligible: specialities.appointmentRequestEligible,
        isActive: specialities.isActive,
      })
      .from(specialities)
      .where(
        and(
          eq(specialities.isActive, true),
          eq(specialities.publicationStatus, 'published'),
        ),
      )
      .orderBy(asc(specialities.displayOrder))
      .limit(20);

    return rows.map((row) => this.mapRow(row));
  }
}

export class DrizzleConsultantRepository implements ConsultantRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private async mapConsultantWithLinks(row: {
    id: string;
    slug: string;
    fullName: string;
    approvedTitle: string | null;
    designationEn: string | null;
    designationTe: string | null;
    specialityId: string;
    qualifications: string;
    consultationTypes: Array<'in_person' | 'follow_up' | 'online'>;
    consultationFeeMinorUnits: number | null;
    feeApproved: boolean;
    verificationStatus: 'provisional' | 'verified' | 'pending_review';
    publicationStatus: 'unpublished' | 'published' | 'archived';
    isActive: boolean;
    appointmentRequestEligible: boolean;
    onlineConsultationEligible: boolean;
    portraitAssetKey: string | null;
    version: number;
  }): Promise<ConsultantEntity> {
    const specLinks = await this.db
      .select({
        specialityId: consultantSpecialities.specialityId,
      })
      .from(consultantSpecialities)
      .where(eq(consultantSpecialities.consultantId, row.id))
      .limit(20);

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
      additionalSpecialityIds: specLinks
        .map((link) => link.specialityId)
        .filter((id) => id !== row.specialityId),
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

  async findById(id: string): Promise<ConsultantEntity | null> {
    const rows = await this.db
      .select({
        id: consultants.id,
        slug: consultants.slug,
        fullName: consultants.fullName,
        approvedTitle: consultants.approvedTitle,
        designationEn: consultants.designationEn,
        designationTe: consultants.designationTe,
        specialityId: consultants.specialityId,
        qualifications: consultants.qualifications,
        consultationTypes: consultants.consultationTypes,
        consultationFeeMinorUnits: consultants.consultationFeeMinorUnits,
        feeApproved: consultants.feeApproved,
        verificationStatus: consultants.verificationStatus,
        publicationStatus: consultants.publicationStatus,
        isActive: consultants.isActive,
        appointmentRequestEligible: consultants.appointmentRequestEligible,
        onlineConsultationEligible: consultants.onlineConsultationEligible,
        portraitAssetKey: consultants.portraitAssetKey,
        version: consultants.version,
      })
      .from(consultants)
      .where(eq(consultants.id, id))
      .limit(1);

    return rows[0] ? this.mapConsultantWithLinks(rows[0]) : null;
  }

  async findBySlug(slug: string): Promise<ConsultantEntity | null> {
    const rows = await this.db
      .select({
        id: consultants.id,
        slug: consultants.slug,
        fullName: consultants.fullName,
        approvedTitle: consultants.approvedTitle,
        designationEn: consultants.designationEn,
        designationTe: consultants.designationTe,
        specialityId: consultants.specialityId,
        qualifications: consultants.qualifications,
        consultationTypes: consultants.consultationTypes,
        consultationFeeMinorUnits: consultants.consultationFeeMinorUnits,
        feeApproved: consultants.feeApproved,
        verificationStatus: consultants.verificationStatus,
        publicationStatus: consultants.publicationStatus,
        isActive: consultants.isActive,
        appointmentRequestEligible: consultants.appointmentRequestEligible,
        onlineConsultationEligible: consultants.onlineConsultationEligible,
        portraitAssetKey: consultants.portraitAssetKey,
        version: consultants.version,
      })
      .from(consultants)
      .where(eq(consultants.slug, slug))
      .limit(1);

    return rows[0] ? this.mapConsultantWithLinks(rows[0]) : null;
  }

  async listPublished(
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<ConsultantEntity>> {
    const rows = await this.db
      .select({
        id: consultants.id,
        slug: consultants.slug,
        fullName: consultants.fullName,
        approvedTitle: consultants.approvedTitle,
        designationEn: consultants.designationEn,
        designationTe: consultants.designationTe,
        specialityId: consultants.specialityId,
        qualifications: consultants.qualifications,
        consultationTypes: consultants.consultationTypes,
        consultationFeeMinorUnits: consultants.consultationFeeMinorUnits,
        feeApproved: consultants.feeApproved,
        verificationStatus: consultants.verificationStatus,
        publicationStatus: consultants.publicationStatus,
        isActive: consultants.isActive,
        appointmentRequestEligible: consultants.appointmentRequestEligible,
        onlineConsultationEligible: consultants.onlineConsultationEligible,
        portraitAssetKey: consultants.portraitAssetKey,
        version: consultants.version,
      })
      .from(consultants)
      .where(
        and(
          eq(consultants.isActive, true),
          eq(consultants.publicationStatus, 'published'),
          eq(consultants.verificationStatus, 'verified'),
        ),
      )
      .orderBy(asc(consultants.displayOrder))
      .limit(clampLimit(pagination.limit))
      .offset(clampOffset(pagination.offset));

    return Promise.all(rows.map((row) => this.mapConsultantWithLinks(row)));
  }

  async listPublishedBySpeciality(
    specialityId: string,
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<ConsultantEntity>> {
    const rows = await this.db
      .select({
        id: consultants.id,
        slug: consultants.slug,
        fullName: consultants.fullName,
        approvedTitle: consultants.approvedTitle,
        designationEn: consultants.designationEn,
        designationTe: consultants.designationTe,
        specialityId: consultants.specialityId,
        qualifications: consultants.qualifications,
        consultationTypes: consultants.consultationTypes,
        consultationFeeMinorUnits: consultants.consultationFeeMinorUnits,
        feeApproved: consultants.feeApproved,
        verificationStatus: consultants.verificationStatus,
        publicationStatus: consultants.publicationStatus,
        isActive: consultants.isActive,
        appointmentRequestEligible: consultants.appointmentRequestEligible,
        onlineConsultationEligible: consultants.onlineConsultationEligible,
        portraitAssetKey: consultants.portraitAssetKey,
        version: consultants.version,
      })
      .from(consultants)
      .where(
        and(
          eq(consultants.specialityId, specialityId),
          eq(consultants.isActive, true),
          eq(consultants.publicationStatus, 'published'),
          eq(consultants.verificationStatus, 'verified'),
        ),
      )
      .orderBy(asc(consultants.displayOrder))
      .limit(clampLimit(pagination.limit))
      .offset(clampOffset(pagination.offset));

    return Promise.all(rows.map((row) => this.mapConsultantWithLinks(row)));
  }

  async lockConsultantForAllocation(consultantId: string): Promise<void> {
    await this.db
      .select({ id: consultants.id })
      .from(consultants)
      .where(eq(consultants.id, consultantId))
      .for('update');
  }
}

export class DrizzleConsultantScheduleRepository
  implements ConsultantScheduleRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async findApprovedByConsultant(
    consultantId: string,
  ): Promise<ReadonlyArray<ConsultantScheduleEntity>> {
    const rows = await this.db
      .select({
        id: consultantSchedules.id,
        consultantId: consultantSchedules.consultantId,
        dayOfWeek: consultantSchedules.dayOfWeek,
        sessionId: consultantSchedules.sessionId,
        consultationType: consultantSchedules.consultationType,
        startTime: consultantSchedules.startTime,
        endTime: consultantSchedules.endTime,
        effectiveStartDate: consultantSchedules.effectiveStartDate,
        effectiveEndDate: consultantSchedules.effectiveEndDate,
        slotDurationMinutes: consultantSchedules.slotDurationMinutes,
        approvedCapacity: consultantSchedules.approvedCapacity,
        appointmentRequestEligible: consultantSchedules.appointmentRequestEligible,
        approvalStatus: consultantSchedules.approvalStatus,
        isActive: consultantSchedules.isActive,
        version: consultantSchedules.version,
      })
      .from(consultantSchedules)
      .where(
        and(
          eq(consultantSchedules.consultantId, consultantId),
          eq(consultantSchedules.isActive, true),
          eq(consultantSchedules.approvalStatus, 'approved'),
        ),
      )
      .limit(50);

    return rows.map((row) => ({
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
    }));
  }
}

export class DrizzleScheduleExceptionRepository
  implements ScheduleExceptionRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async findApprovedForConsultantAndDate(
    consultantId: string,
    isoDate: string,
  ): Promise<ReadonlyArray<ScheduleExceptionEntity>> {
    const rows = await this.db
      .select({
        id: consultantScheduleExceptions.id,
        consultantId: consultantScheduleExceptions.consultantId,
        exceptionDate: consultantScheduleExceptions.exceptionDate,
        exceptionType: consultantScheduleExceptions.exceptionType,
        sessionScope: consultantScheduleExceptions.sessionScope,
        overrideStartTime: consultantScheduleExceptions.overrideStartTime,
        overrideEndTime: consultantScheduleExceptions.overrideEndTime,
        replacementCapacity: consultantScheduleExceptions.replacementCapacity,
        internalReason: consultantScheduleExceptions.internalReason,
        reasonSummaryEn: consultantScheduleExceptions.reasonSummaryEn,
        reasonSummaryTe: consultantScheduleExceptions.reasonSummaryTe,
        approvalStatus: consultantScheduleExceptions.approvalStatus,
        isActive: consultantScheduleExceptions.isActive,
      })
      .from(consultantScheduleExceptions)
      .where(
        and(
          eq(consultantScheduleExceptions.exceptionDate, isoDate),
          eq(consultantScheduleExceptions.isActive, true),
          eq(consultantScheduleExceptions.approvalStatus, 'approved'),
          or(
            eq(consultantScheduleExceptions.consultantId, consultantId),
            isNull(consultantScheduleExceptions.consultantId),
          ),
        ),
      )
      .limit(20);

    return rows.map((row) => ({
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
    }));
  }
}

export class DrizzleHospitalClosureRepository implements HospitalClosureRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async findApprovedForDate(isoDate: string): Promise<ReadonlyArray<HospitalClosureEntity>> {
    const rows = await this.db
      .select({
        id: hospitalClosures.id,
        closureDate: hospitalClosures.closureDate,
        serviceScope: hospitalClosures.serviceScope,
        specialityId: hospitalClosures.specialityId,
        sessionId: hospitalClosures.sessionId,
        publicInfoEn: hospitalClosures.publicInfoEn,
        publicInfoTe: hospitalClosures.publicInfoTe,
        internalReason: hospitalClosures.internalReason,
        approvalStatus: hospitalClosures.approvalStatus,
        isActive: hospitalClosures.isActive,
      })
      .from(hospitalClosures)
      .where(
        and(
          eq(hospitalClosures.closureDate, isoDate),
          eq(hospitalClosures.isActive, true),
          eq(hospitalClosures.approvalStatus, 'approved'),
        ),
      )
      .limit(20);

    return rows.map((row) => ({
      id: row.id,
      closureDate: row.closureDate,
      serviceScope: row.serviceScope,
      specialityId: row.specialityId,
      sessionId: row.sessionId,
      publicInfo:
        row.publicInfoEn && row.publicInfoTe
          ? { en: row.publicInfoEn, te: row.publicInfoTe }
          : null,
      internalReason: row.internalReason,
      approvalStatus: row.approvalStatus,
      isActive: row.isActive,
    }));
  }
}
