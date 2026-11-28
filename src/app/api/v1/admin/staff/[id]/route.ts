import {
  handleGetAdminStaffDetail,
  handlePatchAdminStaffAccount,
} from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetAdminStaffDetail(request, id);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePatchAdminStaffAccount(request, id);
}
