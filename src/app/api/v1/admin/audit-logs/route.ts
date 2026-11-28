import { handleGetAdminAuditLogs } from '@/server/api/handlers/admin-operations-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAuditLogs(request);
}
