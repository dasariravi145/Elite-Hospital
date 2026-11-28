import {
  handleGetAdminProvidersStatus,
  handlePostAdminProviderReadinessCheck,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminProvidersStatus(request);
}

export async function POST(request: Request) {
  return handlePostAdminProviderReadinessCheck(request);
}
