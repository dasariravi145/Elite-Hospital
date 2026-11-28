import { handlePostAdminPasswordRecovery } from '@/server/api/handlers/admin-auth-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostAdminPasswordRecovery(request);
}
