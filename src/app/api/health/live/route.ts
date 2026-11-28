import { handleGetHealthLive } from '@/server/api/handlers/appointment-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetHealthLive(request);
}
