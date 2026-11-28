import { handleGetAdminSession } from '@/server/api/handlers/admin-auth-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminSession(request);
}
