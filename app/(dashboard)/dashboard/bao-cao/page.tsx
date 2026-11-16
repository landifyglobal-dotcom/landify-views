import { getMyReportsAction } from '@/app/actions/my-reports.actions';
import { MyReportsPanel } from '@/components/dashboard/MyReportsPanel';
import { getMyProfile } from '@/app/actions/profile.actions';
import { redirect } from 'next/navigation';

type SearchParams = {
  status?: string;
  page?: string;
};

const STATUSES = new Set([
  'all',
  'pending',
  'resolved',
  'dismissed',
  'rejected',
  'cancelled',
]);

export default async function DashboardReportsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const profile = await getMyProfile();
  if (!profile) redirect('/login');

  const statusRaw = String(searchParams?.status ?? 'all').trim().toLowerCase();
  const status = STATUSES.has(statusRaw) ? statusRaw : 'all';
  const page = Math.max(1, Number(searchParams?.page) || 1);

  const data = await getMyReportsAction({
    page,
    limit: 20,
    status: status === 'all' ? undefined : status,
  });

  // Page chỉ dành cho user đã gửi báo cáo — truy cập trực tiếp khi chưa có → về dashboard
  if (!data.error && data.total === 0 && status === 'all' && page === 1) {
    redirect('/dashboard');
  }

  return (
    <MyReportsPanel
      items={data.items}
      total={data.total}
      page={data.page}
      totalPages={data.totalPages}
      filters={{ status }}
      error={data.error}
    />
  );
}
