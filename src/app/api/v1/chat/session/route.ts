import { handlePostChatSession } from '@/server/api/handlers/chat-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostChatSession(request);
}
