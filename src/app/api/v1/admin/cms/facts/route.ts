import {
  handleGetAdminCmsFacts,
  handlePostAdminCmsFact,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsFacts(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsFact(request);
}
