import {
  handleGetAdminCmsPages,
  handlePostAdminCmsPage,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsPages(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsPage(request);
}
