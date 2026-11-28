import { handlePostAdminMfaVerify } from '@/server/api/handlers/admin-auth-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostAdminMfaVerify(request, undefined, 'recovery_code');
}
