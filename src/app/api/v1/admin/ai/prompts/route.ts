import {
  handleGetAdminAiPrompts,
  handlePatchAdminAiPromptActivate,
  handlePostAdminAiPromptDraft,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAiPrompts(request);
}

export async function POST(request: Request) {
  return handlePostAdminAiPromptDraft(request);
}

export async function PATCH(request: Request) {
  return handlePatchAdminAiPromptActivate(request);
}
