import {
  handleGetAdminCmsAnnouncements,
  handlePostAdminCmsAnnouncement,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsAnnouncements(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsAnnouncement(request);
}
