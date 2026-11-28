import {
  handleGetAdminOperationsHealth,
  handlePostAdminOperationsHealthAck,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminOperationsHealth(request);
}

export async function POST(request: Request) {
  return handlePostAdminOperationsHealthAck(request);
}
