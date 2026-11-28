import { handlePostInternalDeliveryCallback } from '@/server/api/handlers/communication-webhook-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostInternalDeliveryCallback(request);
}
