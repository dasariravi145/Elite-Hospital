import { handlePostAdminStaffInvitation } from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostAdminStaffInvitation(request);
}
