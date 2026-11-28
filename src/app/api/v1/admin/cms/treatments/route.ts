import {
  handleGetAdminCmsTreatments,
  handlePostAdminCmsTreatment,
} from '@/server/api/handlers/admin-cms-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCmsTreatments(request);
}

export async function POST(request: Request) {
  return handlePostAdminCmsTreatment(request);
}
