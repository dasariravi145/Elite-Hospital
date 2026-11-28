import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function AdminReportsIndexPage() {
  redirect('/admin/reports/appointments');
}
