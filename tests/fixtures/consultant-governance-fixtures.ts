import {
  buildPublicPreviewDtoFromParts,
  buildSpecialityGovernanceDto,
} from '@/domain/admin/consultant-snapshot-helpers';
import type {
  AdminConsultantDossierDTO,
  AdminConsultantListItemDTO,
  ConsolidatedScheduleCalendarDTO,
  ConsultantConsultationFeeEntity,
  ConsultantLeaveRequestEntity,
  ConsultantOperationalStatus,
  ConsultantPublicationWorkflowState,
  ConsultantQualificationGovernanceEntity,
  ConsultantRegistrationVerificationState,
  ConsultantSchedulingMode,
  ConsultantSpecialityAssignmentEntity,
  ConsultationCapacityRuleEntity,
  ManagedMediaAssetEntity,
  ScheduleConflictTaskEntity,
} from '@/domain/admin/consultant-types';
import type {
  AppointmentAllocationEntity,
  AppointmentEntity,
  ConsultantEntity,
  ConsultantScheduleEntity,
  HospitalClosureEntity,
  ScheduleExceptionEntity,
  SpecialityEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { addCalendarDaysIso } from '@/lib/date-time/hospital-time';
import type { ConsultantGovernanceRepository } from '@/repositories/admin-interfaces';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export interface InMemoryConsultantMetaRecord {
  consultantId: string;
  biography: LocalizedText | null;
  verifiedYearsOfExperience: number | null;
  clinicalInterests: LocalizedText[];
  languagesSpoken: Locale[];
  portraitAlt: LocalizedText | null;
  portraitConsentApproved: boolean;
  schedulingMode: ConsultantSchedulingMode;
  generalConsultationSchedule: LocalizedText | null;
  displayOrder: number;
  sourceReference: string;
  registrationNumber: string | null;
  registrationAuthority: string | null;
  registrationVerificationState: ConsultantRegistrationVerificationState;
  verificationSource: string | null;
  internalVerificationNotes: string | null;
  registrationDisplayApproved: boolean;
  reverificationDueAt: Date | null;
  verifiedByStaffId: string | null;
  lastVerifiedAt: Date | null;
  operationalStatus: ConsultantOperationalStatus;
  profileWorkflowStatus: ConsultantPublicationWorkflowState;
  approvedPublicSnapshot: Record<string, unknown> | null;
  lastPublishedByStaffId: string | null;
  lastPublishedAt: Date | null;
  seoTitle: LocalizedText | null;
  seoDescription: LocalizedText | null;
  updatedAt: Date;
}

export interface InMemorySpecialityMetaRecord {
  specialityId: string;
  headline: LocalizedText | null;
  introduction: LocalizedText[];
  approvedServices: LocalizedText[];
  faqs: Array<{ id: string; question: LocalizedText; answer: LocalizedText }>;
  heroImageAssetId: string | null;
  seoTitle: LocalizedText | null;
  seoDescription: LocalizedText | null;
  medicalReviewStatus: 'pending_medical_review' | 'reviewed';
  reviewedByStaffId: string | null;
  lastReviewedAt: Date | null;
  version: number;
}

export interface InMemoryConsultantProfileChangeRequestRecord {
  id: string;
  consultantId: string;
  submittedByStaffId: string;
  requestedChangesSummary: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'DECLINED';
  createdAt: Date;
  version: number;
}

export interface InMemoryConsultantGovernanceState {
  consultantMeta: Record<string, InMemoryConsultantMetaRecord>;
  qualifications: ConsultantQualificationGovernanceEntity[];
  specialityAssignments: Array<{
    id: string;
    consultantId: string;
    specialityId: string;
    isPrimary: boolean;
    relationshipStatus: 'ACTIVE' | 'INACTIVE';
    verificationStatus: VerificationStatus;
    effectiveStartDate: string | null;
    effectiveEndDate: string | null;
  }>;
  consultationFees: ConsultantConsultationFeeEntity[];
  leaveRequests: ConsultantLeaveRequestEntity[];
  capacityRules: ConsultationCapacityRuleEntity[];
  profileChangeRequests: InMemoryConsultantProfileChangeRequestRecord[];
  specialityMeta: Record<string, InMemorySpecialityMetaRecord>;
  conflictTasks: ScheduleConflictTaskEntity[];
  managedMediaAssets: ManagedMediaAssetEntity[];
}

export interface InMemoryConsultantGovernanceParentState {
  specialities: SpecialityEntity[];
  consultants: ConsultantEntity[];
  schedules: ConsultantScheduleEntity[];
  exceptions: ScheduleExceptionEntity[];
  closures: HospitalClosureEntity[];
  allocations: AppointmentAllocationEntity[];
  appointments: AppointmentEntity[];
  consultantGovernance?: InMemoryConsultantGovernanceState;
}

export function createDefaultInMemoryConsultantGovernanceState(): InMemoryConsultantGovernanceState {
  return {
    consultantMeta: {},
    qualifications: [],
    specialityAssignments: [],
    consultationFees: [],
    leaveRequests: [],
    capacityRules: [],
    profileChangeRequests: [],
    specialityMeta: {},
    conflictTasks: [],
    managedMediaAssets: [
      {
        id: '91000000-0000-4000-8000-000000000001',
        assetKey: 'hero_hospital_exterior',
        objectKey: 'public-registry/hero_hospital_exterior',
        category: 'hospital_campus',
        mimeType: 'image/png',
        byteSize: 245760,
        width: 1400,
        height: 900,
        altEn: 'Elite Hospital main entrance and reception exterior in Tirupati',
        altTe: 'తిరుపతిలోని ఎలైట్ హాస్పిటల్ ప్రధాన ప్రవేశ ద్వారం',
        provenance: 'hospital_approved_public_media_registry',
        consentApproved: true,
        publicationEligible: true,
        storageProviderStatus: 'approved_registry',
        createdAt: new Date('2026-11-25T00:00:00.000Z'),
        updatedAt: new Date('2026-11-25T00:00:00.000Z'),
        version: 1,
      },
    ],
  };
}

function getOrCreateConsultantMeta(
  gov: InMemoryConsultantGovernanceState,
  c: ConsultantEntity,
): InMemoryConsultantMetaRecord {
  const existing = gov.consultantMeta[c.id];
  if (existing) {
    return existing;
  }
  const created: InMemoryConsultantMetaRecord = {
    consultantId: c.id,
    biography: null,
    verifiedYearsOfExperience: null,
    clinicalInterests: [],
    languagesSpoken: ['en', 'te'],
    portraitAlt: null,
    portraitConsentApproved: false,
    schedulingMode: 'session_based',
    generalConsultationSchedule: null,
    displayOrder: 100,
    sourceReference: 'in_memory_fixture',
    registrationNumber: null,
    registrationAuthority: null,
    registrationVerificationState:
      c.verificationStatus === 'verified'
        ? 'VERIFIED'
        : c.verificationStatus === 'pending_review'
          ? 'PENDING_REVIEW'
          : 'UNVERIFIED',
    verificationSource: null,
    internalVerificationNotes: null,
    registrationDisplayApproved: false,
    reverificationDueAt: null,
    verifiedByStaffId: null,
    lastVerifiedAt: c.verificationStatus === 'verified' ? new Date('2026-11-25T00:00:00.000Z') : null,
    operationalStatus: c.isActive ? 'ACTIVE' : 'INACTIVE',
    profileWorkflowStatus: c.publicationStatus === 'published' ? 'PUBLISHED' : 'DRAFT',
    approvedPublicSnapshot: null,
    lastPublishedByStaffId: null,
    lastPublishedAt: c.publicationStatus === 'published' ? new Date('2026-11-25T00:00:00.000Z') : null,
    seoTitle: null,
    seoDescription: null,
    updatedAt: new Date('2026-11-25T00:00:00.000Z'),
  };
  gov.consultantMeta[c.id] = created;
  return created;
}

function ensureInitialSpecialityAssignments(
  gov: InMemoryConsultantGovernanceState,
  c: ConsultantEntity,
): void {
  const existing = gov.specialityAssignments.filter((a) => a.consultantId === c.id);
  if (existing.length > 0) return;
  gov.specialityAssignments.push({
    id: `ca-prim-${c.id}`,
    consultantId: c.id,
    specialityId: c.primarySpecialityId,
    isPrimary: true,
    relationshipStatus: 'ACTIVE',
    verificationStatus: c.verificationStatus,
    effectiveStartDate: null,
    effectiveEndDate: null,
  });
  for (const addId of c.additionalSpecialityIds) {
    gov.specialityAssignments.push({
      id: `ca-add-${c.id}-${addId}`,
      consultantId: c.id,
      specialityId: addId,
      isPrimary: false,
      relationshipStatus: 'ACTIVE',
      verificationStatus: c.verificationStatus,
      effectiveStartDate: null,
      effectiveEndDate: null,
    });
  }
}

export function buildInMemoryConsultantGovernanceRepository(
  s: InMemoryConsultantGovernanceParentState,
  nextUuid: () => string,
): ConsultantGovernanceRepository {
  if (!s.consultantGovernance) {
    s.consultantGovernance = createDefaultInMemoryConsultantGovernanceState();
  }
  const gov = s.consultantGovernance;

  const displayName = (c: ConsultantEntity): string =>
    c.approvedTitle ? `${c.approvedTitle} ${c.fullName}`.trim() : c.fullName;

  const resolveAssignments = (c: ConsultantEntity): ConsultantSpecialityAssignmentEntity[] => {
    ensureInitialSpecialityAssignments(gov, c);
    return gov.specialityAssignments
      .filter((a) => a.consultantId === c.id)
      .map((a) => {
        const sp = s.specialities.find((item) => item.id === a.specialityId);
        if (!sp) return null;
        return {
          id: a.id,
          consultantId: a.consultantId,
          specialityId: a.specialityId,
          specialitySlug: sp.slug,
          specialityName: sp.name,
          isPrimary: a.isPrimary,
          relationshipStatus: a.relationshipStatus,
          verificationStatus: a.verificationStatus,
          effectiveStartDate: a.effectiveStartDate,
          effectiveEndDate: a.effectiveEndDate,
        };
      })
      .filter((v): v is ConsultantSpecialityAssignmentEntity => v !== null);
  };

  const buildDossier = (c: ConsultantEntity): AdminConsultantDossierDTO => {
    const meta = getOrCreateConsultantMeta(gov, c);
    const assignments = resolveAssignments(c);
    const primarySpec = s.specialities.find((sp) => sp.id === c.primarySpecialityId) ?? null;
    const qualifications = gov.qualifications
      .filter((q) => q.consultantId === c.id)
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const fees = gov.consultationFees.filter((f) => f.consultantId === c.id);
    const nameStr = displayName(c);

    const preview = buildPublicPreviewDtoFromParts({
      id: c.id,
      slug: c.slug,
      fullName: c.fullName,
      approvedTitle: c.approvedTitle,
      designation: c.designation,
      primarySpecialitySlug: (primarySpec?.slug as SpecialitySlug) ?? 'general-medicine',
      additionalSpecialitySlugs: assignments
        .filter((a) => !a.isPrimary && a.relationshipStatus === 'ACTIVE')
        .map((a) => a.specialitySlug),
      qualifications,
      qualificationsSummary: c.qualifications,
      registrationDisplayApproved: meta.registrationDisplayApproved,
      registrationVerificationState: meta.registrationVerificationState,
      registrationNumber: meta.registrationNumber,
      registrationAuthority: meta.registrationAuthority,
      lastVerifiedAt: meta.lastVerifiedAt,
      biography: meta.biography,
      clinicalInterests: meta.clinicalInterests,
      verifiedYearsOfExperience: meta.verifiedYearsOfExperience,
      languagesSpoken: meta.languagesSpoken,
      portraitConsentApproved: meta.portraitConsentApproved,
      portraitAssetKey: c.portraitAssetKey,
      consultationTypes: c.consultationTypes,
      fees,
      generalConsultationSchedule: meta.generalConsultationSchedule,
      operationalStatus: meta.operationalStatus,
      appointmentRequestEligible: c.appointmentRequestEligible,
      onlineConsultationEligible: c.onlineConsultationEligible,
      displayOrder: meta.displayOrder,
    });

    return {
      id: c.id,
      slug: c.slug,
      displayName: nameStr,
      fullName: c.fullName,
      approvedTitle: c.approvedTitle,
      designation: c.designation,
      primarySpecialityId: c.primarySpecialityId,
      primarySpecialityName: primarySpec ? primarySpec.name : null,
      additionalSpecialities: assignments
        .filter((a) => !a.isPrimary && a.relationshipStatus === 'ACTIVE')
        .map((a) => ({ id: a.specialityId, name: a.specialityName })),
      portraitAssetKey: c.portraitAssetKey,
      portraitConsentApproved: meta.portraitConsentApproved,
      registrationVerificationState: meta.registrationVerificationState,
      verificationStatus: c.verificationStatus,
      publicationStatus: c.publicationStatus,
      profileWorkflowStatus: meta.profileWorkflowStatus,
      operationalStatus: meta.operationalStatus,
      isActive: c.isActive,
      appointmentRequestEligible: c.appointmentRequestEligible,
      updatedAtIso: meta.updatedAt.toISOString(),
      version: c.version,
      qualificationsSummary: c.qualifications,
      qualifications,
      specialityAssignments: assignments,
      biography: meta.biography,
      verifiedYearsOfExperience: meta.verifiedYearsOfExperience,
      clinicalInterests: meta.clinicalInterests,
      languagesSpoken: meta.languagesSpoken,
      consultationTypes: c.consultationTypes,
      schedulingMode: meta.schedulingMode,
      onlineConsultationEligible: c.onlineConsultationEligible,
      generalConsultationSchedule: meta.generalConsultationSchedule,
      portraitAlt: meta.portraitAlt,
      seo: {
        title: meta.seoTitle,
        description: meta.seoDescription,
      },
      registrationPrivate: {
        registrationNumber: meta.registrationNumber,
        registrationAuthority: meta.registrationAuthority,
        verificationSource: meta.verificationSource,
        registrationDisplayApproved: meta.registrationDisplayApproved,
        reverificationDueAtIso: meta.reverificationDueAt?.toISOString() ?? null,
        verifiedByStaffId: meta.verifiedByStaffId,
        verifiedAtIso: meta.lastVerifiedAt?.toISOString() ?? null,
        internalVerificationNotes: meta.internalVerificationNotes,
      },
      fees,
      schedules: s.schedules.filter((r) => r.consultantId === c.id),
      exceptions: s.exceptions.filter((ex) => ex.consultantId === c.id),
      leaveRequests: gov.leaveRequests.filter((l) => l.consultantId === c.id),
      capacityRules: gov.capacityRules.filter((cr) => cr.consultantId === c.id),
      profileChangeRequests: gov.profileChangeRequests
        .filter((pr) => pr.consultantId === c.id)
        .map((pr) => ({
          id: pr.id,
          summary: pr.requestedChangesSummary,
          status: pr.status,
          createdAtIso: pr.createdAt.toISOString(),
          version: pr.version,
        })),
      hasPublishedSnapshot: Boolean(meta.approvedPublicSnapshot),
      approvedPublicSnapshotDto: meta.approvedPublicSnapshot
        ? (meta.approvedPublicSnapshot as unknown as ConsultantPublicDTO)
        : null,
      publicPreviewDto: preview,
    };
  };

  return {
    async listConsultantsDirectory(params) {
      let rows = s.consultants.slice();
      if (params.assignedConsultantIdFilter) {
        rows = rows.filter((c) => c.id === params.assignedConsultantIdFilter);
      }
      if (params.verificationStatus) {
        rows = rows.filter((c) => c.verificationStatus === params.verificationStatus);
      }
      if (params.publicationStatus) {
        rows = rows.filter((c) => c.publicationStatus === params.publicationStatus);
      }
      if (params.operationalStatus) {
        rows = rows.filter(
          (c) => getOrCreateConsultantMeta(gov, c).operationalStatus === params.operationalStatus,
        );
      }
      if (params.isActive !== undefined) {
        rows = rows.filter((c) => c.isActive === params.isActive);
      }
      if (params.specialityId) {
        rows = rows.filter(
          (c) =>
            c.primarySpecialityId === params.specialityId ||
            c.additionalSpecialityIds.includes(params.specialityId!),
        );
      }
      if (params.search?.trim()) {
        const q = params.search.trim().toLowerCase();
        rows = rows.filter(
          (c) =>
            c.fullName.toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q) ||
            c.qualifications.toLowerCase().includes(q),
        );
      }
      const dossiers = rows.map(buildDossier);
      if (params.sortBy === 'name_asc') {
        dossiers.sort((a, b) => a.fullName.localeCompare(b.fullName));
      } else if (params.sortBy === 'updated_desc') {
        dossiers.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
      } else {
        dossiers.sort(
          (a, b) =>
            getOrCreateConsultantMeta(gov, s.consultants.find((c) => c.id === a.id)!).displayOrder -
            getOrCreateConsultantMeta(gov, s.consultants.find((c) => c.id === b.id)!).displayOrder,
        );
      }
      const slice = dossiers.slice(
        params.pagination.offset,
        params.pagination.offset + params.pagination.limit,
      );
      return {
        items: slice as ReadonlyArray<AdminConsultantListItemDTO>,
        totalCount: dossiers.length,
      };
    },

    async findConsultantDossier(consultantId) {
      const c = s.consultants.find((item) => item.id === consultantId);
      return c ? buildDossier(c) : null;
    },

    async findConsultantVersionBySlug(slug) {
      const c = s.consultants.find((item) => item.slug === slug);
      return c ? { id: c.id, slug: c.slug } : null;
    },

    async createConsultantProfile(input) {
      if (s.consultants.some((c) => c.slug === input.slug)) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: `Slug ${input.slug} already exists.`,
        });
      }
      const id = nextUuid();
      const now = new Date();
      const entity: ConsultantEntity = {
        id,
        slug: input.slug,
        fullName: input.fullName,
        approvedTitle: input.approvedTitle,
        designation: input.designation,
        primarySpecialityId: input.primarySpecialityId,
        additionalSpecialityIds: [...input.additionalSpecialityIds],
        qualifications: input.qualificationsSummary,
        consultationTypes: [...input.consultationTypes],
        consultationFeeMinorUnits: null,
        feeCurrency: 'INR',
        feeApproved: false,
        verificationStatus: 'provisional',
        publicationStatus: 'unpublished',
        isActive: false,
        appointmentRequestEligible: input.appointmentRequestEligible,
        onlineConsultationEligible: input.onlineConsultationEligible,
        portraitAssetKey: input.portraitAssetKey,
        version: 1,
      };
      s.consultants.push(entity);
      gov.consultantMeta[id] = {
        consultantId: id,
        biography: input.biography,
        verifiedYearsOfExperience: input.verifiedYearsOfExperience,
        clinicalInterests: [...input.clinicalInterests],
        languagesSpoken: [...input.languagesSpoken],
        portraitAlt: input.portraitAlt,
        portraitConsentApproved: input.portraitConsentApproved,
        schedulingMode: input.schedulingMode,
        generalConsultationSchedule: input.generalConsultationSchedule,
        displayOrder: input.displayOrder,
        sourceReference: input.sourceReference,
        registrationNumber: input.registrationNumber,
        registrationAuthority: input.registrationAuthority,
        registrationVerificationState: 'UNVERIFIED',
        verificationSource: null,
        internalVerificationNotes: null,
        registrationDisplayApproved: false,
        reverificationDueAt: null,
        verifiedByStaffId: null,
        lastVerifiedAt: null,
        operationalStatus: 'INACTIVE',
        profileWorkflowStatus: 'DRAFT',
        approvedPublicSnapshot: null,
        lastPublishedByStaffId: null,
        lastPublishedAt: null,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        updatedAt: now,
      };
      ensureInitialSpecialityAssignments(gov, entity);
      return buildDossier(entity);
    },

    async updateConsultantProfileWithOptimisticLock(input) {
      const idx = s.consultants.findIndex((c) => c.id === input.consultantId);
      const existing = idx >= 0 ? s.consultants[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: `Optimistic lock failure updating consultant ${input.consultantId}.`,
        });
      }
      const meta = getOrCreateConsultantMeta(gov, existing);
      const updated: ConsultantEntity = {
        ...existing,
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.approvedTitle !== undefined ? { approvedTitle: input.approvedTitle } : {}),
        ...(input.designation !== undefined ? { designation: input.designation } : {}),
        ...(input.primarySpecialityId !== undefined
          ? { primarySpecialityId: input.primarySpecialityId }
          : {}),
        ...(input.qualificationsSummary !== undefined
          ? { qualifications: input.qualificationsSummary }
          : {}),
        ...(input.portraitAssetKey !== undefined
          ? { portraitAssetKey: input.portraitAssetKey }
          : {}),
        ...(input.consultationTypes !== undefined
          ? { consultationTypes: [...input.consultationTypes] }
          : {}),
        ...(input.onlineConsultationEligible !== undefined
          ? { onlineConsultationEligible: input.onlineConsultationEligible }
          : {}),
        ...(input.appointmentRequestEligible !== undefined
          ? { appointmentRequestEligible: input.appointmentRequestEligible }
          : {}),
        version: existing.version + 1,
      };
      s.consultants[idx] = updated;
      gov.consultantMeta[existing.id] = {
        ...meta,
        ...(input.biography !== undefined ? { biography: input.biography } : {}),
        ...(input.verifiedYearsOfExperience !== undefined
          ? { verifiedYearsOfExperience: input.verifiedYearsOfExperience }
          : {}),
        ...(input.clinicalInterests !== undefined
          ? { clinicalInterests: [...input.clinicalInterests] }
          : {}),
        ...(input.languagesSpoken !== undefined
          ? { languagesSpoken: [...input.languagesSpoken] }
          : {}),
        ...(input.portraitAlt !== undefined ? { portraitAlt: input.portraitAlt } : {}),
        ...(input.portraitConsentApproved !== undefined
          ? { portraitConsentApproved: input.portraitConsentApproved }
          : {}),
        ...(input.schedulingMode !== undefined ? { schedulingMode: input.schedulingMode } : {}),
        ...(input.generalConsultationSchedule !== undefined
          ? { generalConsultationSchedule: input.generalConsultationSchedule }
          : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.registrationNumber !== undefined
          ? { registrationNumber: input.registrationNumber }
          : {}),
        ...(input.registrationAuthority !== undefined
          ? { registrationAuthority: input.registrationAuthority }
          : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
        ...(input.profileWorkflowStatus !== undefined
          ? { profileWorkflowStatus: input.profileWorkflowStatus }
          : {}),
        updatedAt: new Date(),
      };
      return buildDossier(updated);
    },

    async upsertConsultantSpecialityAssignments(input) {
      const idx = s.consultants.findIndex((c) => c.id === input.consultantId);
      const existing = idx >= 0 ? s.consultants[idx] : undefined;
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Consultant not found.',
        });
      }
      s.consultants[idx] = {
        ...existing,
        primarySpecialityId: input.primarySpecialityId,
        additionalSpecialityIds: [...input.additionalSpecialityIds],
      };
      const allIds = Array.from(
        new Set([input.primarySpecialityId, ...input.additionalSpecialityIds]),
      );
      for (const row of gov.specialityAssignments) {
        if (row.consultantId === input.consultantId && !allIds.includes(row.specialityId)) {
          row.relationshipStatus = 'INACTIVE';
          row.isPrimary = false;
        }
      }
      for (const sid of allIds) {
        const isPrimary = sid === input.primarySpecialityId;
        const found = gov.specialityAssignments.find(
          (a) => a.consultantId === input.consultantId && a.specialityId === sid,
        );
        if (found) {
          found.isPrimary = isPrimary;
          found.relationshipStatus = 'ACTIVE';
          if (input.verificationStatus) found.verificationStatus = input.verificationStatus;
        } else {
          gov.specialityAssignments.push({
            id: nextUuid(),
            consultantId: input.consultantId,
            specialityId: sid,
            isPrimary,
            relationshipStatus: 'ACTIVE',
            verificationStatus: input.verificationStatus ?? 'pending_review',
            effectiveStartDate: null,
            effectiveEndDate: null,
          });
        }
      }
      return resolveAssignments(s.consultants[idx]!);
    },

    async addQualification(input) {
      const created: ConsultantQualificationGovernanceEntity = {
        id: nextUuid(),
        consultantId: input.consultantId,
        degreeName: input.degreeName,
        institution: input.institution,
        completionYear: input.completionYear,
        trainingNote: input.trainingNote,
        approvedForPublic: false,
        verificationStatus: 'pending_review',
        displayOrder: input.displayOrder,
        verifiedByStaffId: null,
        verifiedAt: null,
        createdAt: new Date(),
      };
      gov.qualifications.push(created);
      return created;
    },

    async updateQualification(input) {
      const idx = gov.qualifications.findIndex(
        (q) => q.id === input.qualificationId && q.consultantId === input.consultantId,
      );
      const q = idx >= 0 ? gov.qualifications[idx] : undefined;
      if (!q) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Qualification not found.',
        });
      }
      const updated: ConsultantQualificationGovernanceEntity = {
        ...q,
        ...(input.degreeName !== undefined ? { degreeName: input.degreeName } : {}),
        ...(input.institution !== undefined ? { institution: input.institution } : {}),
        ...(input.completionYear !== undefined ? { completionYear: input.completionYear } : {}),
        ...(input.trainingNote !== undefined ? { trainingNote: input.trainingNote } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      };
      gov.qualifications[idx] = updated;
      return updated;
    },

    async verifyQualification(input) {
      const idx = gov.qualifications.findIndex(
        (q) => q.id === input.qualificationId && q.consultantId === input.consultantId,
      );
      const q = idx >= 0 ? gov.qualifications[idx] : undefined;
      if (!q) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Qualification not found.',
        });
      }
      const updated: ConsultantQualificationGovernanceEntity = {
        ...q,
        verificationStatus: input.verificationStatus,
        approvedForPublic: input.approvedForPublic,
        verifiedByStaffId: input.verifiedByStaffId,
        verifiedAt: input.verifiedAt,
      };
      gov.qualifications[idx] = updated;
      return updated;
    },

    async reorderQualifications(consultantId, orderedIds) {
      orderedIds.forEach((id, idx) => {
        const q = gov.qualifications.find(
          (item) => item.id === id && item.consultantId === consultantId,
        );
        if (q) {
          gov.qualifications[gov.qualifications.indexOf(q)] = { ...q, displayOrder: idx };
        }
      });
    },

    async deleteQualification(qualificationId, consultantId) {
      gov.qualifications = gov.qualifications.filter(
        (q) => !(q.id === qualificationId && q.consultantId === consultantId),
      );
    },

    async verifyConsultantRegistration(input) {
      const idx = s.consultants.findIndex((c) => c.id === input.consultantId);
      const existing = idx >= 0 ? s.consultants[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure verifying consultant registration.',
        });
      }
      const meta = getOrCreateConsultantMeta(gov, existing);
      s.consultants[idx] = {
        ...existing,
        verificationStatus: input.verificationStatus,
        version: existing.version + 1,
      };
      gov.consultantMeta[existing.id] = {
        ...meta,
        registrationVerificationState: input.registrationVerificationState,
        registrationNumber: input.registrationNumber,
        registrationAuthority: input.registrationAuthority,
        verificationSource: input.verificationSource,
        internalVerificationNotes: input.internalVerificationNotes,
        registrationDisplayApproved: input.registrationDisplayApproved,
        reverificationDueAt: input.reverificationDueAt,
        verifiedByStaffId: input.verifiedByStaffId,
        lastVerifiedAt: input.verifiedAt,
        updatedAt: new Date(),
      };
      return buildDossier(s.consultants[idx]!);
    },

    async transitionConsultantPublicationWorkflow(input) {
      const idx = s.consultants.findIndex((c) => c.id === input.consultantId);
      const existing = idx >= 0 ? s.consultants[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating consultant publication workflow.',
        });
      }
      const meta = getOrCreateConsultantMeta(gov, existing);
      s.consultants[idx] = {
        ...existing,
        publicationStatus: input.publicationStatus,
        ...(input.publicationStatus === 'published' ? { isActive: true } : {}),
        version: existing.version + 1,
      };
      gov.consultantMeta[existing.id] = {
        ...meta,
        profileWorkflowStatus: input.profileWorkflowStatus,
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
        ...(input.publishedAt !== undefined ? { lastPublishedAt: input.publishedAt } : {}),
        updatedAt: new Date(),
      };
      return buildDossier(s.consultants[idx]!);
    },

    async transitionConsultantOperationalStatus(input) {
      const idx = s.consultants.findIndex((c) => c.id === input.consultantId);
      const existing = idx >= 0 ? s.consultants[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure changing consultant operational status.',
        });
      }
      const meta = getOrCreateConsultantMeta(gov, existing);
      s.consultants[idx] = {
        ...existing,
        isActive: input.isActive,
        appointmentRequestEligible: input.appointmentRequestEligible,
        ...(input.operationalStatus === 'ARCHIVED' ? { publicationStatus: 'archived' as const } : {}),
        version: existing.version + 1,
      };
      gov.consultantMeta[existing.id] = {
        ...meta,
        operationalStatus: input.operationalStatus,
        ...(input.operationalStatus === 'ARCHIVED'
          ? { profileWorkflowStatus: 'ARCHIVED' as const }
          : {}),
        updatedAt: new Date(),
      };
      return buildDossier(s.consultants[idx]!);
    },

    async submitConsultantProfileChangeRequest(input) {
      const rec: InMemoryConsultantProfileChangeRequestRecord = {
        id: nextUuid(),
        consultantId: input.consultantId,
        submittedByStaffId: input.submittedByStaffId,
        requestedChangesSummary: { ...input.requestedChangesSummary },
        status: 'PENDING',
        createdAt: new Date(),
        version: 1,
      };
      gov.profileChangeRequests.push(rec);
      return { id: rec.id, version: rec.version };
    },

    async listManagedMediaAssets(category) {
      return category
        ? gov.managedMediaAssets.filter((m) => m.category === category)
        : [...gov.managedMediaAssets];
    },

    async registerManagedMediaAsset(input) {
      const now = new Date();
      const created: ManagedMediaAssetEntity = {
        id: nextUuid(),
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
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      gov.managedMediaAssets.push(created);
      return created;
    },

    async listSpecialitiesGovernance() {
      return s.specialities.map((sp) => buildSpecialityGovernanceDto(sp, s.consultants, gov));
    },

    async findSpecialityGovernanceById(specialityId) {
      const sp = s.specialities.find((item) => item.id === specialityId);
      return sp ? buildSpecialityGovernanceDto(sp, s.consultants, gov) : null;
    },

    async updateSpecialityGovernance(input) {
      const idx = s.specialities.findIndex((sp) => sp.id === input.specialityId);
      const existingSp = idx >= 0 ? s.specialities[idx] : undefined;
      if (!existingSp) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Speciality not found.',
        });
      }
      const existingMeta = gov.specialityMeta[existingSp.id] ?? {
        specialityId: existingSp.id,
        headline: null,
        introduction: [],
        approvedServices: [],
        faqs: [],
        heroImageAssetId: null,
        seoTitle: null,
        seoDescription: null,
        medicalReviewStatus:
          existingSp.verificationStatus === 'verified' ? 'reviewed' : 'pending_medical_review',
        reviewedByStaffId: null,
        lastReviewedAt: null,
        version: 1,
      };
      if (existingMeta.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating speciality.',
        });
      }
      s.specialities[idx] = {
        ...existingSp,
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.appointmentRequestEligible !== undefined
          ? { appointmentRequestEligible: input.appointmentRequestEligible }
          : {}),
        ...(input.resetMedicalReview ? { verificationStatus: 'pending_review' } : {}),
      };
      gov.specialityMeta[existingSp.id] = {
        ...existingMeta,
        ...(input.headline !== undefined ? { headline: input.headline } : {}),
        ...(input.introduction !== undefined ? { introduction: [...input.introduction] } : {}),
        ...(input.approvedServices !== undefined
          ? { approvedServices: [...input.approvedServices] }
          : {}),
        ...(input.faqs !== undefined ? { faqs: [...input.faqs] } : {}),
        ...(input.heroImageAssetId !== undefined
          ? { heroImageAssetId: input.heroImageAssetId }
          : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
        ...(input.resetMedicalReview
          ? { medicalReviewStatus: 'pending_medical_review', lastReviewedAt: null }
          : {}),
        version: existingMeta.version + 1,
      };
      return buildSpecialityGovernanceDto(s.specialities[idx]!, s.consultants, gov);
    },

    async reviewSpecialityClinicalContent(input) {
      const idx = s.specialities.findIndex((sp) => sp.id === input.specialityId);
      const existingSp = idx >= 0 ? s.specialities[idx] : undefined;
      if (!existingSp) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Speciality not found.',
        });
      }
      const existingMeta = gov.specialityMeta[existingSp.id] ?? {
        specialityId: existingSp.id,
        headline: null,
        introduction: [],
        approvedServices: [],
        faqs: [],
        heroImageAssetId: null,
        seoTitle: null,
        seoDescription: null,
        medicalReviewStatus: 'pending_medical_review',
        reviewedByStaffId: null,
        lastReviewedAt: null,
        version: 1,
      };
      if (existingMeta.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure reviewing speciality.',
        });
      }
      s.specialities[idx] = {
        ...existingSp,
        verificationStatus: input.verificationStatus,
      };
      gov.specialityMeta[existingSp.id] = {
        ...existingMeta,
        medicalReviewStatus: input.medicalReviewStatus,
        reviewedByStaffId: input.reviewedByStaffId,
        lastReviewedAt: input.reviewedAt,
        version: existingMeta.version + 1,
      };
      return buildSpecialityGovernanceDto(s.specialities[idx]!, s.consultants, gov);
    },

    async publishSpecialityGovernance(input) {
      const idx = s.specialities.findIndex((sp) => sp.id === input.specialityId);
      const existingSp = idx >= 0 ? s.specialities[idx] : undefined;
      if (!existingSp) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Speciality not found.',
        });
      }
      const existingMeta = gov.specialityMeta[existingSp.id] ?? {
        specialityId: existingSp.id,
        headline: null,
        introduction: [],
        approvedServices: [],
        faqs: [],
        heroImageAssetId: null,
        seoTitle: null,
        seoDescription: null,
        medicalReviewStatus:
          existingSp.verificationStatus === 'verified' ? 'reviewed' : 'pending_medical_review',
        reviewedByStaffId: null,
        lastReviewedAt: null,
        version: 1,
      };
      if (existingMeta.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure publishing speciality.',
        });
      }
      s.specialities[idx] = {
        ...existingSp,
        publicationStatus: input.publicationStatus,
        isActive: input.publicationStatus === 'published',
      };
      gov.specialityMeta[existingSp.id] = {
        ...existingMeta,
        version: existingMeta.version + 1,
      };
      return buildSpecialityGovernanceDto(s.specialities[idx]!, s.consultants, gov);
    },

    async upsertConsultationFee(input) {
      const now = new Date();
      if (input.feeId) {
        const idx = gov.consultationFees.findIndex(
          (f) => f.id === input.feeId && f.consultantId === input.consultantId,
        );
        const existing = idx >= 0 ? gov.consultationFees[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating consultation fee.',
          });
        }
        const updated: ConsultantConsultationFeeEntity = {
          ...existing,
          consultationType: input.consultationType,
          amountMinorUnits: input.amountMinorUnits,
          effectiveStartDate: input.effectiveStartDate,
          effectiveEndDate: input.effectiveEndDate,
          approvalStatus: 'pending_review',
          approvedForPublic: false,
          updatedAt: now,
          version: existing.version + 1,
        };
        gov.consultationFees[idx] = updated;
        return updated;
      }
      const created: ConsultantConsultationFeeEntity = {
        id: nextUuid(),
        consultantId: input.consultantId,
        consultationType: input.consultationType,
        amountMinorUnits: input.amountMinorUnits,
        currency: 'INR',
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate,
        approvalStatus: 'draft',
        approvedForPublic: false,
        approvedByStaffId: null,
        approvedAt: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      gov.consultationFees.push(created);
      return created;
    },

    async approveConsultationFee(input) {
      const idx = gov.consultationFees.findIndex(
        (f) => f.id === input.feeId && f.consultantId === input.consultantId,
      );
      const existing = idx >= 0 ? gov.consultationFees[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure approving consultation fee.',
        });
      }
      const updated: ConsultantConsultationFeeEntity = {
        ...existing,
        approvalStatus: input.approvalStatus,
        approvedForPublic: input.approvedForPublic,
        approvedByStaffId: input.approvedByStaffId,
        approvedAt: input.approvedAt,
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      gov.consultationFees[idx] = updated;
      const cIdx = s.consultants.findIndex((c) => c.id === input.consultantId);
      if (cIdx >= 0 && updated.consultationType === 'in_person' && input.approvedForPublic) {
        s.consultants[cIdx] = {
          ...s.consultants[cIdx]!,
          consultationFeeMinorUnits: updated.amountMinorUnits,
          feeApproved: true,
        };
      }
      return updated;
    },

    async listSchedulesByConsultant(consultantId) {
      return s.schedules.filter((r) => r.consultantId === consultantId);
    },

    async findScheduleRuleById(ruleId) {
      return s.schedules.find((r) => r.id === ruleId) ?? null;
    },

    async createScheduleRule(input) {
      const created: ConsultantScheduleEntity = {
        id: nextUuid(),
        consultantId: input.consultantId,
        dayOfWeek: input.dayOfWeek,
        sessionId: input.sessionId,
        consultationType: input.consultationType,
        startTime24: input.startTime24,
        endTime24: input.endTime24,
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate,
        slotDurationMinutes: input.slotDurationMinutes,
        approvedCapacity: input.approvedCapacity,
        appointmentRequestEligible: input.appointmentRequestEligible,
        approvalStatus: input.approvalStatus,
        isActive: input.isActive,
        version: 1,
      };
      s.schedules.push(created);
      return created;
    },

    async updateScheduleRuleWithOptimisticLock(input) {
      const idx = s.schedules.findIndex((r) => r.id === input.ruleId);
      const existing = idx >= 0 ? s.schedules[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating schedule rule.',
        });
      }
      const updated: ConsultantScheduleEntity = {
        ...existing,
        ...(input.startTime24 !== undefined ? { startTime24: input.startTime24 } : {}),
        ...(input.endTime24 !== undefined ? { endTime24: input.endTime24 } : {}),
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
        ...(input.approvalStatus !== undefined ? { approvalStatus: input.approvalStatus } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        version: existing.version + 1,
      };
      s.schedules[idx] = updated;
      return updated;
    },

    async listCapacityRules(params) {
      return params.consultantId
        ? gov.capacityRules.filter((r) => r.consultantId === params.consultantId)
        : [...gov.capacityRules];
    },

    async upsertCapacityRule(input) {
      const now = new Date();
      if (input.ruleId) {
        const idx = gov.capacityRules.findIndex((r) => r.id === input.ruleId);
        const existing = idx >= 0 ? gov.capacityRules[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating capacity rule.',
          });
        }
        const updated: ConsultationCapacityRuleEntity = {
          ...existing,
          schedulingMode: input.schedulingMode,
          maxConfirmedAppointments: input.maxConfirmedAppointments,
          slotDurationMinutes: input.slotDurationMinutes,
          effectiveStartDate: input.effectiveStartDate,
          effectiveEndDate: input.effectiveEndDate,
          approvalStatus: input.approvalStatus,
          isActive: input.isActive,
          updatedAt: now,
          version: existing.version + 1,
        };
        gov.capacityRules[idx] = updated;
        return updated;
      }
      const created: ConsultationCapacityRuleEntity = {
        id: nextUuid(),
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
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      gov.capacityRules.push(created);
      return created;
    },

    async listLeaveRequests(params) {
      let rows = gov.leaveRequests.slice();
      if (params.consultantId) rows = rows.filter((l) => l.consultantId === params.consultantId);
      if (params.status) rows = rows.filter((l) => l.status === params.status);
      if (params.dateFromIso) rows = rows.filter((l) => l.leaveEndDate >= params.dateFromIso!);
      if (params.dateToIso) rows = rows.filter((l) => l.leaveStartDate <= params.dateToIso!);
      if (params.pagination) {
        rows = rows.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        );
      }
      return rows;
    },

    async findLeaveRequestById(leaveId) {
      return gov.leaveRequests.find((l) => l.id === leaveId) ?? null;
    },

    async createLeaveRequest(input) {
      const c = s.consultants.find((item) => item.id === input.consultantId);
      const now = new Date();
      const created: ConsultantLeaveRequestEntity = {
        id: nextUuid(),
        consultantId: input.consultantId,
        consultantName: c ? displayName(c) : 'Consultant',
        submittedByStaffId: input.submittedByStaffId,
        leaveStartDate: input.leaveStartDate,
        leaveEndDate: input.leaveEndDate,
        isFullDay: input.isFullDay,
        startTime24: input.startTime24,
        endTime24: input.endTime24,
        reasonCategory: input.reasonCategory,
        status: 'REQUESTED',
        reviewedByStaffId: null,
        reviewedAt: null,
        operationalImpactSummary: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      gov.leaveRequests.push(created);
      return created;
    },

    async updateLeaveRequestDecision(input) {
      const idx = gov.leaveRequests.findIndex((l) => l.id === input.leaveId);
      const existing = idx >= 0 ? gov.leaveRequests[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating leave request.',
        });
      }
      const updated: ConsultantLeaveRequestEntity = {
        ...existing,
        status: input.nextStatus,
        ...(input.reviewedByStaffId !== undefined
          ? { reviewedByStaffId: input.reviewedByStaffId }
          : {}),
        ...(input.reviewedAt !== undefined ? { reviewedAt: input.reviewedAt } : {}),
        ...(input.operationalImpactSummary !== undefined
          ? { operationalImpactSummary: input.operationalImpactSummary }
          : {}),
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      gov.leaveRequests[idx] = updated;
      return updated;
    },

    async listScheduleExceptions(params) {
      return s.exceptions.filter((ex) => {
        if (params.consultantId && ex.consultantId !== params.consultantId) return false;
        if (params.dateFromIso && ex.exceptionDate < params.dateFromIso) return false;
        if (params.dateToIso && ex.exceptionDate > params.dateToIso) return false;
        return true;
      });
    },

    async createScheduleException(input) {
      const created: ScheduleExceptionEntity = {
        id: nextUuid(),
        consultantId: input.consultantId,
        exceptionDate: input.exceptionDate,
        exceptionType: input.exceptionType,
        sessionScope: input.sessionScope,
        overrideStartTime24: input.overrideStartTime24,
        overrideEndTime24: input.overrideEndTime24,
        replacementCapacity: input.replacementCapacity,
        internalReason: input.internalReason,
        publicNote: input.publicNote,
        approvalStatus: input.approvalStatus,
        isActive: true,
      };
      s.exceptions.push(created);
      return created;
    },

    async listHospitalClosures(params) {
      return s.closures.filter((cl) => {
        if (params.dateFromIso && cl.closureDate < params.dateFromIso) return false;
        if (params.dateToIso && cl.closureDate > params.dateToIso) return false;
        return true;
      });
    },

    async createHospitalClosure(input) {
      const created: HospitalClosureEntity = {
        id: nextUuid(),
        closureDate: input.closureDate,
        serviceScope: input.serviceScope,
        specialityId: input.specialityId,
        sessionId: input.sessionId,
        publicInfo: input.publicInfo,
        internalReason: input.internalReason,
        approvalStatus: input.approvalStatus,
        isActive: true,
      };
      s.closures.push(created);
      return created;
    },

    async updateHospitalClosureStatus(input) {
      const idx = s.closures.findIndex((cl) => cl.id === input.closureId);
      const existing = idx >= 0 ? s.closures[idx] : undefined;
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Hospital closure not found.',
        });
      }
      const updated: HospitalClosureEntity = {
        ...existing,
        isActive: input.isActive,
        approvalStatus: input.approvalStatus,
      };
      s.closures[idx] = updated;
      return updated;
    },

    async listConflictTasks(params) {
      return gov.conflictTasks.filter((t) => {
        if (params.resolutionStatus && t.resolutionStatus !== params.resolutionStatus) return false;
        if (params.consultantId && t.consultantId !== params.consultantId) return false;
        return true;
      });
    },

    async createConflictTask(input) {
      const c = input.consultantId
        ? s.consultants.find((item) => item.id === input.consultantId)
        : null;
      const now = new Date();
      const created: ScheduleConflictTaskEntity = {
        id: nextUuid(),
        conflictType: input.conflictType,
        consultantId: input.consultantId,
        consultantName: c ? displayName(c) : null,
        specialityId: input.specialityId,
        conflictDate: input.conflictDate,
        affectedAppointmentCount: input.affectedAppointmentIds.length,
        affectedAppointmentIds: [...input.affectedAppointmentIds],
        sourceEntityType: input.sourceEntityType,
        sourceEntityId: input.sourceEntityId,
        resolutionStatus: 'OPEN',
        resolvedByStaffId: null,
        resolvedAt: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      gov.conflictTasks.push(created);
      return created;
    },

    async updateConflictTaskResolution(input) {
      const idx = gov.conflictTasks.findIndex((t) => t.id === input.conflictId);
      const existing = idx >= 0 ? gov.conflictTasks[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating conflict task.',
        });
      }
      const updated: ScheduleConflictTaskEntity = {
        ...existing,
        resolutionStatus: input.resolutionStatus,
        resolvedByStaffId: input.resolvedByStaffId,
        resolvedAt: input.resolvedAt,
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      gov.conflictTasks[idx] = updated;
      return updated;
    },

    async listActiveAllocationsForConsultant(consultantId, dateFromIso, dateToIso) {
      return s.allocations.filter((al) => {
        if (al.consultantId !== consultantId || al.allocationStatus !== 'ACTIVE') return false;
        if (dateFromIso && al.slotDate < dateFromIso) return false;
        if (dateToIso && al.slotDate > dateToIso) return false;
        return true;
      });
    },

    async getConsolidatedScheduleCalendar(params): Promise<ConsolidatedScheduleCalendarDTO> {
      const dates: string[] = [];
      let cur = params.dateFromIso;
      while (cur <= params.dateToIso && dates.length < 31) {
        dates.push(cur);
        cur = addCalendarDaysIso(cur, 1);
      }

      const consultantRows = s.consultants.filter((c) => {
        if (params.consultantId && c.id !== params.consultantId) return false;
        if (params.specialityId && c.primarySpecialityId !== params.specialityId) return false;
        return c.isActive || getOrCreateConsultantMeta(gov, c).operationalStatus === 'ACTIVE';
      });
      const cIds = new Set(consultantRows.map((c) => c.id));
      const allocCounts: Record<string, number> = {};
      for (const al of s.allocations) {
        if (
          al.allocationStatus === 'ACTIVE' &&
          cIds.has(al.consultantId) &&
          al.slotDate >= params.dateFromIso &&
          al.slotDate <= params.dateToIso
        ) {
          const key = `${al.consultantId}:${al.slotDate}:${al.sessionId}`;
          allocCounts[key] = (allocCounts[key] ?? 0) + 1;
        }
      }

      return {
        viewMode: dates.length <= 1 ? 'day' : dates.length <= 7 ? 'week' : 'month',
        dateFromIso: params.dateFromIso,
        dateToIso: params.dateToIso,
        dates,
        consultants: consultantRows.map((c) => ({
          id: c.id,
          displayName: displayName(c),
          primarySpecialityId: c.primarySpecialityId,
          operationalStatus: getOrCreateConsultantMeta(gov, c).operationalStatus,
        })),
        specialities: s.specialities.map((sp) => ({ id: sp.id, name: sp.name })),
        schedules: s.schedules.filter(
          (r) =>
            cIds.has(r.consultantId) &&
            (params.consultationType ? r.consultationType === params.consultationType : true),
        ),
        leaveRequests: gov.leaveRequests.filter(
          (l) =>
            cIds.has(l.consultantId) &&
            l.leaveEndDate >= params.dateFromIso &&
            l.leaveStartDate <= params.dateToIso,
        ),
        exceptions: s.exceptions.filter(
          (ex) =>
            (ex.consultantId === null || cIds.has(ex.consultantId)) &&
            ex.exceptionDate >= params.dateFromIso &&
            ex.exceptionDate <= params.dateToIso,
        ),
        closures: s.closures.filter(
          (cl) => cl.closureDate >= params.dateFromIso && cl.closureDate <= params.dateToIso,
        ),
        capacityRules: gov.capacityRules.filter((cr) => cIds.has(cr.consultantId)),
        activeAllocationsCountByKey: allocCounts,
      };
    },

    async listPublishedPublicConsultantDossiers() {
      return s.consultants
        .filter(
          (c) =>
            c.isActive &&
            c.verificationStatus === 'verified' &&
            c.publicationStatus === 'published',
        )
        .map(buildDossier)
        .sort((a, b) => a.publicPreviewDto.displayOrder - b.publicPreviewDto.displayOrder);
    },

    async findPublishedPublicConsultantDossierBySlug(slug) {
      const c = s.consultants.find(
        (item) =>
          item.slug === slug &&
          item.isActive &&
          item.verificationStatus === 'verified' &&
          item.publicationStatus === 'published',
      );
      return c ? buildDossier(c) : null;
    },
  };
}
