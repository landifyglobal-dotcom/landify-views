import {
  getPlanningServiceStatusAction,
  listPlanningDgnJobsAction,
} from '@/app/actions/admin-planning.actions';
import { AdminPlanningPanel } from '@/components/admin/AdminPlanningPanel';

export const dynamic = 'force-dynamic';

export default async function AdminPlanningPage({
  searchParams,
}: {
  searchParams?: { status?: string };
}) {
  const status = String(searchParams?.status ?? '');
  const [service, jobs] = await Promise.all([
    getPlanningServiceStatusAction(),
    listPlanningDgnJobsAction({ status, limit: 50 }),
  ]);

  return <AdminPlanningPanel service={service} jobs={jobs} status={status} />;
}
