import {
  handleGetAdminCmsHealthArticles,
  handlePostAdminCmsHealthArticle,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsHealthArticles(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsHealthArticle(request);
}
