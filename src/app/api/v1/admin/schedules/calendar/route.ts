import { handleGetScheduleCalendar } from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetScheduleCalendar(request);
}
