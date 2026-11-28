import { handlePatchAdminOwnProfile } from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  return handlePatchAdminOwnProfile(request);
}
