import { handleGetAdminCommunicationsOverview } from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCommunicationsOverview(request);
}
