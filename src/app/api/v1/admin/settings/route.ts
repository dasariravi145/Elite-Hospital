import {
  handleGetAdminSettings,
  handlePatchAdminSettings,
} from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminSettings(request);
}

export async function PATCH(request: Request) {
  return handlePatchAdminSettings(request);
}
