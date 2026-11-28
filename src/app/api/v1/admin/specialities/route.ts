import { handleGetAdminSpecialities } from '@/server/api/handlers/admin-consultant-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminSpecialities(request);
}
