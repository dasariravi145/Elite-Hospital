import { handlePostAdminAppointmentComplete } from '@/server/api/handlers/admin-reception-appointments-handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostAdminAppointmentComplete(request, id);
}
