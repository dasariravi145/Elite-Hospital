import {
  handleGetAdminCmsReviews,
  handlePostAdminCmsReview,
} from '@/server/api/handlers/admin-cms-editorial-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsReviews(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsReview(request);
}
