import {
  handleDeleteOrArchiveAdminCmsMedia,
  handleGetAdminCmsMediaDetail,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetAdminCmsMediaDetail(request, id);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleDeleteOrArchiveAdminCmsMedia(request, id);
}
