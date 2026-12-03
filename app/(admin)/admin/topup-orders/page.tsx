import { getAdminTopupOrdersAction, getAdminTopupOrderStatsAction } from '@/app/actions/admin-topup.actions';
import { AdminTopupOrdersPanel } from '@/components/admin/AdminTopupOrdersPanel';

type SearchParams = { status?: string; q?: string; page?: string; from?: string; to?: string };
const STATUSES = new Set(['REVIEW', 'PENDING', 'EXPIRED', 'PAID', 'CANCELLED', '']);

/** Mốc thời gian ISO hợp lệ từ URL, sai → bỏ qua */
function isoParam(value: string | undefined) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export default async function AdminTopupOrdersPage({ searchParams }: { searchParams?: SearchParams }) {
  // Mặc định mở tab "Yêu cầu kiểm tra" (việc admin cần xử lý); ?status= (rỗng) = tất cả
  const raw = searchParams?.status === undefined ? 'REVIEW' : String(searchParams.status).toUpperCase();
  const status = STATUSES.has(raw) ? raw : 'REVIEW';
  const search = String(searchParams?.q ?? '').trim();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const from = isoParam(searchParams?.from);
  const to = isoParam(searchParams?.to);
  // Thống kê: theo khoảng thời gian đang tra cứu; chưa chọn → 12 giờ gần nhất
  const [result, statsResult] = await Promise.all([
    getAdminTopupOrdersAction({ status: status || undefined, search, page, from, to }),
    getAdminTopupOrderStatsAction({ from, to }),
  ]);
  return (
    <AdminTopupOrdersPanel
      orders={result.items}
      pagination={result.pagination}
      status={status}
      search={search}
      from={from}
      to={to}
      stats={statsResult.stats}
      statsError={result.forbidden ? null : statsResult.error}
      forbidden={result.forbidden}
      loadError={result.error}
    />
  );
}
