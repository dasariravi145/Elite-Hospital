import {
  handleGetAdminCmsFaqs,
  handlePostAdminCmsFaq,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsFaqs(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsFaq(request);
}
