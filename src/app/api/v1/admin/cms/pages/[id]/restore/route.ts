import { handlePostAdminCmsPageRestore } from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostAdminCmsPageRestore(request, id);
}
