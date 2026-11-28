import {
  handleGetAdminCommunicationsHistory,
  handlePostAdminCommunicationRetry,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCommunicationsHistory(request);
}

export async function POST(request: Request) {
  return handlePostAdminCommunicationRetry(request);
}
