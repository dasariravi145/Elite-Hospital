import {
  handleGetScheduleCapacitySettings,
  handlePostScheduleCapacityOrOpdSettings,
} from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetScheduleCapacitySettings(request);
}

export async function POST(request: Request) {
  return handlePostScheduleCapacityOrOpdSettings(request);
}
