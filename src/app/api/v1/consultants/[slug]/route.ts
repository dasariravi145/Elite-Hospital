import { handleGetConsultantBySlug } from '@/server/api/handlers/public-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  return handleGetConsultantBySlug(request, slug);
}
