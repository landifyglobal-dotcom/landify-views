import { getAdminVisitorStatsAction } from '@/app/actions/admin-stats.actions';
import { AdminVisitorStatsPanel } from '@/components/admin/AdminVisitorStatsPanel';

type SearchParams = { from?: string; to?: string };

/** Mốc thời gian ISO hợp lệ từ URL, sai → bỏ qua */
function isoParam(value: string | undefined) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export default async function AdminVisitorStatsPage({ searchParams }: { searchParams?: SearchParams }) {
  const from = isoParam(searchParams?.from);
  const to = isoParam(searchParams?.to);
  // Không chọn khoảng → API mặc định 30 ngày gần nhất
  const result = await getAdminVisitorStatsAction({ from, to });
  return (
    <AdminVisitorStatsPanel
      stats={result.stats}
      from={from}
      to={to}
      forbidden={result.forbidden}
      loadError={result.error}
    />
  );
}
