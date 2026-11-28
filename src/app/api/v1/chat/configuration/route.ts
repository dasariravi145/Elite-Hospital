import { handleGetChatConfiguration } from '@/server/api/handlers/chat-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetChatConfiguration(request);
}
