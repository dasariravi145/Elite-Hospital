import {
  handleGetConsultantSchedules,
  handlePostConsultantSchedule,
} from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetConsultantSchedules(request, id);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostConsultantSchedule(request, id);
}
