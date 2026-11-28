import {
  handleGetAdminCmsFacilities,
  handlePostAdminCmsFacility,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsFacilities(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsFacility(request);
}
