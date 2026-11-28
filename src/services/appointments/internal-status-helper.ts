import 'server-only';
import { toPublicAppointmentDTO } from '@/domain/appointments/dto-mappers';
import type {
  AppointmentEntity,
  PublicAppointmentDTO,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import type { RepositoryRegistry } from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';

export async function toAppointmentDtoIfVisible(
  appointment: AppointmentEntity,
  repos: RepositoryRegistry,
  locale: Locale | undefined,
  correlationId: string,
): Promise<PublicAppointmentDTO> {
  const [speciality, consultant] = await Promise.all([
    repos.specialities.findById(appointment.specialityId),
    appointment.assignedConsultantId
      ? repos.consultants.findById(appointment.assignedConsultantId)
      : appointment.requestedConsultantId
        ? repos.consultants.findById(appointment.requestedConsultantId)
        : Promise.resolve(null),
  ]);

  if (!speciality) {
    throw new DomainError({
      code: 'INTERNAL_ERROR',
      correlationId,
      internalMessage: 'Speciality linked to appointment not found.',
    });
  }

  return toPublicAppointmentDTO({
    appointment,
    speciality,
    consultant,
    locale,
  });
}
