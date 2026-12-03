import { getAdminRegistrationStatsAction } from '@/app/actions/admin-stats.actions';
import { AdminRegistrationStatsPanel } from '@/components/admin/AdminRegistrationStatsPanel';

type SearchParams = { from?: string; to?: string };

/** Mốc thời gian ISO hợp lệ từ URL, sai → bỏ qua */
function isoParam(value: string | undefined) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export default async function AdminRegistrationStatsPage({ searchParams }: { searchParams?: SearchParams }) {
  const from = isoParam(searchParams?.from);
  const to = isoParam(searchParams?.to);
  // Không chọn khoảng → API mặc định 30 ngày gần nhất
  const result = await getAdminRegistrationStatsAction({ from, to });
  return (
    <AdminRegistrationStatsPanel
      stats={result.stats}
      from={from}
      to={to}
      forbidden={result.forbidden}
      loadError={result.error}
    />
  );
}
