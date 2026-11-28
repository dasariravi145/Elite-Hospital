import {
  handleGetLeaveRequests,
  handlePostLeaveRequest,
} from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetLeaveRequests(request);
}

export async function POST(request: Request) {
  return handlePostLeaveRequest(request);
}
