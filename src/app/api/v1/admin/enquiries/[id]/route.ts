import {
  handleGetAdminEnquiryDetail,
  handlePatchAdminEnquiry,
} from '@/server/api/handlers/admin-reception-enquiries-handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleGetAdminEnquiryDetail(request, id);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePatchAdminEnquiry(request, id);
}
