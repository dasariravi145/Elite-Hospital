import { handlePostAdminStaffResetToken } from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostAdminStaffResetToken(request, id);
}
