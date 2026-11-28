import {
  handleGetScheduleExceptions,
  handlePostScheduleException,
} from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetScheduleExceptions(request);
}

export async function POST(request: Request) {
  return handlePostScheduleException(request);
}
