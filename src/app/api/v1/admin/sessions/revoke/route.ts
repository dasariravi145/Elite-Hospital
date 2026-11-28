import { handlePostAdminSessionsRevoke } from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostAdminSessionsRevoke(request);
}
