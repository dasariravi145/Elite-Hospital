import {
  handlePatchApproveConsultantFee,
  handlePostConsultantFee,
} from '@/server/api/handlers/admin-consultant-governance-handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostConsultantFee(request, id);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePatchApproveConsultantFee(request, id);
}
