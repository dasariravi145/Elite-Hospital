import {
  handleGetAdminMediaAssets,
  handlePostAdminMediaAsset,
} from '@/server/api/handlers/admin-consultant-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminMediaAssets(request);
}

export async function POST(request: Request) {
  return handlePostAdminMediaAsset(request);
}
