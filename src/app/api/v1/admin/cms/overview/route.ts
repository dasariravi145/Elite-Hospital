import { handleGetAdminCmsOverview } from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsOverview(request);
}
