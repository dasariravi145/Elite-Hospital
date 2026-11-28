import {
  handleGetAdminCommunicationReminders,
  handlePutAdminCommunicationReminders,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCommunicationReminders(request);
}

export async function PUT(request: Request) {
  return handlePutAdminCommunicationReminders(request);
}
