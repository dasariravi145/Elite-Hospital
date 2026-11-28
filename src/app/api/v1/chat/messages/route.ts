import { handlePostChatMessages } from '@/server/api/handlers/chat-handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handlePostChatMessages(request);
}
