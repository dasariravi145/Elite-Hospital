import {
  handleGetAdminAppointmentDetail,
  handlePatchAdminAppointmentDetail,
} from '@/server/api/handlers/admin-reception-appointments-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetAdminAppointmentDetail(request, id);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePatchAdminAppointmentDetail(request, id);
}
