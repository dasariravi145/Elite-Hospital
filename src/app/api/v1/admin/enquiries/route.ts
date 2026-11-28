import { handleGetAdminEnquiries } from '@/server/api/handlers/admin-reception-enquiries-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminEnquiries(request);
}
