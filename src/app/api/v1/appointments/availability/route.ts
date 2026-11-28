import { handleGetAppointmentAvailability } from '@/server/api/handlers/public-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAppointmentAvailability(request);
}
