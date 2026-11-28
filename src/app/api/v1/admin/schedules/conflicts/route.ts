import {
  handleGetScheduleConflicts,
  handlePatchScheduleConflict,
} from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetScheduleConflicts(request);
}

export async function PATCH(request: Request) {
  return handlePatchScheduleConflict(request);
}
