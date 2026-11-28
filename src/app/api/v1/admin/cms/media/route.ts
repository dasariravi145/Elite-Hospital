import {
  handleGetAdminCmsMedia,
  handlePostAdminCmsMedia,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsMedia(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsMedia(request);
}
