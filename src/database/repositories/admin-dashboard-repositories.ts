import 'server-only';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import {
  appointmentScheduleAllocations,
  appointments,
  consultants,
  enquiries,
  hospitalSettings,
  patientChangeRequests,
  specialities,
} from '@/database/schema';
import type { DrizzleQueryRunner } from './hospital-content-repositories';
import type {
  AppointmentLifecycleStatus,
  HospitalSettingsRecord,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import type { AdminOperationalQueryRepository } from '@/repositories/admin-interfaces';
import type { LocalizedText } from '@/types/i18n';

export class DrizzleAdminOperationalQueryRepository
  implements AdminOperationalQueryRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async getDashboardMetrics(istDateIso: string) {
    const [awaitingRow, confirmedTodayRow, rescheduleRow, cancelRow, enquiryRow, consultantRow] =
      await Promise.all([
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(appointments)
          .where(inArray(appointments.status, ['REQUESTED', 'UNDER_REVIEW'])),
        this.db
          .select({ count: sql<number>`count(distinct ${appointmentScheduleAllocations.appointmentId})::int` })
          .from(appointmentScheduleAllocations)
          .where(
            and(
              eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
              eq(appointmentScheduleAllocations.slotDate, istDateIso),
            ),
          ),
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(patientChangeRequests)
          .where(
            and(
              eq(patientChangeRequests.status, 'PENDING'),
              eq(patientChangeRequests.requestType, 'RESCHEDULE_REQUEST'),
            ),
          ),
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(patientChangeRequests)
          .where(
            and(
              eq(patientChangeRequests.status, 'PENDING'),
              eq(patientChangeRequests.requestType, 'CANCELLATION_REQUEST'),
            ),
          ),
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(enquiries)
          .where(inArray(enquiries.status, ['RECEIVED', 'UNDER_REVIEW'])),
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(consultants)
          .where(
            and(
              eq(consultants.isActive, true),
              eq(consultants.verificationStatus, 'verified'),
              eq(consultants.publicationStatus, 'published'),
            ),
          ),
      ]);

    return {
      awaitingReviewAppointments: awaitingRow[0]?.count ?? 0,
      confirmedAppointmentsToday: confirmedTodayRow[0]?.count ?? 0,
      pendingRescheduleRequests: rescheduleRow[0]?.count ?? 0,
      pendingCancellationRequests: cancelRow[0]?.count ?? 0,
      openEnquiries: enquiryRow[0]?.count ?? 0,
      activeVerifiedConsultants: consultantRow[0]?.count ?? 0,
    };
  }

  async updateHospitalSettings(input: {
    readonly hospitalKey: string;
    readonly expectedVersion: number;
    readonly appointmentRequestsEnabled?: boolean;
    readonly onlineConsultationEnabled?: boolean;
    readonly bookingWindowDays?: number;
    readonly generalOpeningInfo?: LocalizedText;
    readonly generalOpdInfo?: LocalizedText;
  }): Promise<HospitalSettingsRecord> {
    const rows = await this.db
      .update(hospitalSettings)
      .set({
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
        ...(input.appointmentRequestsEnabled !== undefined
          ? { appointmentRequestsEnabled: input.appointmentRequestsEnabled }
          : {}),
        ...(input.onlineConsultationEnabled !== undefined
          ? { onlineConsultationEnabled: input.onlineConsultationEnabled }
          : {}),
        ...(input.bookingWindowDays !== undefined
          ? { bookingWindowDays: input.bookingWindowDays }
          : {}),
        ...(input.generalOpeningInfo !== undefined
          ? {
              generalOpeningInfoEn: input.generalOpeningInfo.en,
              generalOpeningInfoTe: input.generalOpeningInfo.te,
            }
          : {}),
        ...(input.generalOpdInfo !== undefined
          ? {
              generalOpdInfoEn: input.generalOpdInfo.en,
              generalOpdInfoTe: input.generalOpdInfo.te,
            }
          : {}),
      })
      .where(
        and(
          eq(hospitalSettings.hospitalKey, input.hospitalKey),
          eq(hospitalSettings.version, input.expectedVersion),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Hospital settings version mismatch or missing record.',
      });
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
      generalOpdInfo: {
        en: row.generalOpdInfoEn,
        te: row.generalOpdInfoTe,
      },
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

  async searchAuthorisedAppointments(params: {
    readonly query: string;
    readonly assignedConsultantIdFilter?: string;
    readonly limit: number;
  }) {
    const clean = params.query.trim();
    if (!clean) return [];
    const conditions = [ilike(appointments.referenceCode, `%${clean}%`)];
    if (params.assignedConsultantIdFilter) {
      conditions.push(
        eq(appointments.assignedConsultantId, params.assignedConsultantIdFilter),
      );
    }

    const rows = await this.db
      .select({
        id: appointments.id,
        referenceCode: appointments.referenceCode,
        status: appointments.status,
        preferredDate: appointments.preferredDate,
        assignedConsultantId: appointments.assignedConsultantId,
      })
      .from(appointments)
      .where(and(...conditions))
      .orderBy(desc(appointments.createdAt))
      .limit(Math.max(1, Math.min(params.limit, 10)));

    return rows.map((row) => ({
      ...row,
      status: row.status as AppointmentLifecycleStatus,
    }));
  }

  async searchConsultants(params: { readonly query: string; readonly limit: number }) {
    const clean = params.query.trim();
    if (!clean) return [];
    const pattern = `%${clean}%`;
    return this.db
      .select({
        id: consultants.id,
        slug: consultants.slug,
        fullName: consultants.fullName,
        verificationStatus: consultants.verificationStatus,
        publicationStatus: consultants.publicationStatus,
      })
      .from(consultants)
      .where(or(ilike(consultants.fullName, pattern), ilike(consultants.slug, pattern)))
      .limit(Math.max(1, Math.min(params.limit, 10)));
  }

  async searchSpecialities(params: { readonly query: string; readonly limit: number }) {
    const clean = params.query.trim();
    if (!clean) return [];
    const pattern = `%${clean}%`;
    return this.db
      .select({
        id: specialities.id,
        slug: specialities.slug,
        nameEn: specialities.nameEn,
      })
      .from(specialities)
      .where(or(ilike(specialities.nameEn, pattern), ilike(specialities.slug, pattern)))
      .limit(Math.max(1, Math.min(params.limit, 10)));
  }

  async searchEnquiries(params: { readonly query: string; readonly limit: number }) {
    const clean = params.query.trim();
    if (!clean) return [];
    const pattern = `%${clean}%`;
    return this.db
      .select({
        id: enquiries.id,
        referenceCode: enquiries.referenceCode,
        category: enquiries.category,
        status: enquiries.status,
      })
      .from(enquiries)
      .where(ilike(enquiries.referenceCode, pattern))
      .orderBy(desc(enquiries.createdAt))
      .limit(Math.max(1, Math.min(params.limit, 10)));
  }
}
