import {
  handleGetAdminCommunicationTemplates,
  handlePatchAdminCommunicationTemplateApprove,
  handlePostAdminCommunicationTemplateDraft,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminCommunicationTemplates(request);
}

export async function POST(request: Request) {
  return handlePostAdminCommunicationTemplateDraft(request);
}

export async function PATCH(request: Request) {
  return handlePatchAdminCommunicationTemplateApprove(request);
}
