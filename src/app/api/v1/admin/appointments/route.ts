import {
  handleGetAdminAppointments,
  handlePostAdminAppointment,
} from '@/server/api/handlers/admin-reception-appointments-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAppointments(request);
}

export async function POST(request: Request) {
  return handlePostAdminAppointment(request);
}
