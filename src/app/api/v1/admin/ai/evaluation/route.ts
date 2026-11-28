import {
  handleGetAdminAiEvaluation,
  handlePostAdminAiEvaluationPrepare,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAiEvaluation(request);
}

export async function POST(request: Request) {
  return handlePostAdminAiEvaluationPrepare(request);
}
