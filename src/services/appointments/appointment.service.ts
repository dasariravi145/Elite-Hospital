import 'server-only';
import type {
  AppointmentRecord,
  AppointmentRequestInput,
  AppointmentSlot,
  AppointmentStatusQuery,
  ReceptionActionInput,
} from '@/types/appointments';
import type { SpecialitySlug } from '@/types/hospital';

export interface AppointmentServiceContract {
  listAvailableSlots(params: {
    specialitySlug: SpecialitySlug;
    date: string;
    consultantId?: string;
  }): Promise<ReadonlyArray<AppointmentSlot>>;

  submitAppointmentRequest(
    input: AppointmentRequestInput,
  ): Promise<AppointmentRecord>;

  lookupAppointmentStatus(
    query: AppointmentStatusQuery,
  ): Promise<AppointmentRecord | null>;

  performReceptionAction(input: ReceptionActionInput): Promise<AppointmentRecord>;
}

/**
 * Phase 01 architectural boundary: persistent booking workflows and reception
 * confirmation endpoints will bind to PostgreSQL + Drizzle in subsequent prompts.
 */
export class FoundationAppointmentService implements AppointmentServiceContract {
  async listAvailableSlots(): Promise<ReadonlyArray<AppointmentSlot>> {
    return [];
  }

  async submitAppointmentRequest(): Promise<AppointmentRecord> {
    throw new Error(
      'Appointment submission service is not yet activated in the foundation phase.',
    );
  }

  async lookupAppointmentStatus(): Promise<AppointmentRecord | null> {
    return null;
  }

  async performReceptionAction(): Promise<AppointmentRecord> {
    throw new Error(
      'Reception management actions are not yet activated in the foundation phase.',
    );
  }
}
