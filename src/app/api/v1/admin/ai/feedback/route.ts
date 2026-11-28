import {
  handleGetAdminAiFeedback,
  handlePostAdminAiFeedbackReview,
} from '@/server/api/handlers/admin-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetAdminAiFeedback(request);
}

export async function POST(request: Request) {
  return handlePostAdminAiFeedbackReview(request);
}
