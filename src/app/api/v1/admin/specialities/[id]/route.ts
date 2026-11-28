import {
  handleGetAdminSpecialityDetail,
  handlePatchAdminSpeciality,
} from '@/server/api/handlers/admin-consultant-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetAdminSpecialityDetail(request, id);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePatchAdminSpeciality(request, id);
}
