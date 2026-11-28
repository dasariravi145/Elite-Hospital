import {
  handleGetAdminAiSettings,
  handlePutAdminAiSettings,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAiSettings(request);
}

export async function PUT(request: Request) {
  return handlePutAdminAiSettings(request);
}
