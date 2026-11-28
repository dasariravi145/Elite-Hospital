import { handlePostAdminEnquiryResponse } from '@/server/api/handlers/admin-reception-enquiries-handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePostAdminEnquiryResponse(request, id);
}
