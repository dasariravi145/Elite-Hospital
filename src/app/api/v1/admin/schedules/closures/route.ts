import {
  handleGetHospitalClosures,
  handlePatchHospitalClosure,
  handlePostHospitalClosure,
} from '@/server/api/handlers/admin-schedule-governance-handlers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleGetHospitalClosures(request);
}

export async function POST(request: Request) {
  return handlePostHospitalClosure(request);
}

export async function PATCH(request: Request) {
  return handlePatchHospitalClosure(request);
}
