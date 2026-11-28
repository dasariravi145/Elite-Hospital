import {
  handleGetWhatsAppWebhookVerify,
  handlePostWhatsAppWebhookEvents,
} from '@/server/api/handlers/communication-webhook-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetWhatsAppWebhookVerify(request);
}

export async function POST(request: Request) {
  return handlePostWhatsAppWebhookEvents(request);
}
