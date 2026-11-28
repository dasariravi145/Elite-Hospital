import { handleGetAdminAppointmentReports } from '@/server/api/handlers/admin-reception-appointments-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAppointmentReports(request);
}
