import {
  handleGetAdminCmsGallery,
  handlePostAdminCmsGallery,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsGallery(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsGallery(request);
}
