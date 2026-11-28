import {
  handleGetAdminCmsLegal,
  handlePatchAdminCmsLegal,
  handlePostAdminCmsLegal,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsLegal(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsLegal(request);
}

export async function PATCH(request: Request) {
  return handlePatchAdminCmsLegal(request);
}
