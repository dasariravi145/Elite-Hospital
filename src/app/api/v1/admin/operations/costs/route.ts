import {
  handleGetAdminOperationsCosts,
  handlePutAdminOperationsBudgets,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminOperationsCosts(request);
}

export async function PUT(request: Request) {
  return handlePutAdminOperationsBudgets(request);
}
