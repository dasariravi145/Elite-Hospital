import { handlePostUnpublishConsultant } from '@/server/api/handlers/admin-consultant-governance-handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostUnpublishConsultant(request, id);
}
