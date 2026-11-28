import {
  handleGetAdminCmsSeo,
  handlePostAdminCmsSeo,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsSeo(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsSeo(request);
}
