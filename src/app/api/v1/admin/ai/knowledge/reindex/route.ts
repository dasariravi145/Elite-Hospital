import { handlePostAdminAiKnowledgeReindex } from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostAdminAiKnowledgeReindex(request);
}
