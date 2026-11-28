import {
  handleGetAdminCmsHealthArticleDetail,
  handlePatchAdminCmsHealthArticleLifecycle,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetAdminCmsHealthArticleDetail(request, id);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePatchAdminCmsHealthArticleLifecycle(request, id);
}
