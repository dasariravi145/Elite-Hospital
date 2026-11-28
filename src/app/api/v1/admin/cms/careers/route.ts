import {
  handleGetAdminCmsCareers,
  handlePostAdminCmsCareer,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsCareers(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsCareer(request);
}
