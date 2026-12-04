import type { Metadata } from 'next';
import { getMyReputationAction } from '@/app/actions/reputation.actions';
import { ReputationPanel } from '@/components/dashboard/ReputationPanel';

export const metadata: Metadata = { title: 'Điểm uy tín' };

type SearchParams = { page?: string };

/** Điểm uy tín người đăng: điểm hiện tại, bảng cộng / trừ điểm theo vai trò, lịch sử biến động */
export default async function DashboardReputationPage({ searchParams }: { searchParams?: SearchParams }) {
  const page = Math.max(1, Math.trunc(Number(searchParams?.page)) || 1);
  const { data, error } = await getMyReputationAction(page);
  return <ReputationPanel data={data} error={error} />;
}
