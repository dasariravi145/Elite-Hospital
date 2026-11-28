import {
  handleGetAdminConsultants,
  handlePostAdminConsultant,
} from '@/server/api/handlers/admin-consultant-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminConsultants(request);
}

export async function POST(request: Request) {
  return handlePostAdminConsultant(request);
}
