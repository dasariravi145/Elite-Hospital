import { handlePostAppointments } from '@/server/api/handlers/appointment-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostAppointments(request);
}
