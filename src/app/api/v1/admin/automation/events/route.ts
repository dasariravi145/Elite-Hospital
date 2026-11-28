import {
  handleGetAdminAutomationEvents,
  handlePostAdminAutomationEventRetry,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAutomationEvents(request);
}

export async function POST(request: Request) {
  return handlePostAdminAutomationEventRetry(request);
}
