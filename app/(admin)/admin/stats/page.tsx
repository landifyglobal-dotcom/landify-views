import { getAdminStatsOverviewAction } from '@/app/actions/admin-stats.actions';
import { StatsBarChart } from '@/components/admin/StatsBarChart';
import { StatsRangeFilter } from '@/components/admin/StatsRangeFilter';
import { StatsColumns } from '@/components/admin/StatsColumns';
import { StatsDonut, type DonutRow } from '@/components/admin/StatsDonut';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

const DAY_OPTIONS = [7, 14, 30, 90, 180, 365];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Màu chuỗi — bộ đã kiểm bằng validate_palette (xanh dương / cam / ngọc / vàng) */
const C_USERS = '#257de0';
const C_LISTINGS = '#f47230';
const C_ACCOUNTS = '#00b894';
const C_ANON = '#f2a600';

const C_PREV = '#cbd5e1';
const C_PIE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'];

const nf = new Intl.NumberFormat('vi-VN');

/** Màu theo thực thể: khóa cố định giữ màu, khóa lạ lấy lần lượt các màu còn lại (không lặp màu) */
function donutRows(
  rows: Array<{ key: string; count: number }>,
  labels: Record<string, string>,
  fixed: Record<string, number> = {},
): DonutRow[] {
  const used = new Set(Object.values(fixed));
  const free = C_PIE.map((_, i) => i).filter((i) => !used.has(i));
  let next = 0;
  return rows.map((r) => {
    const slot = fixed[r.key] ?? free[next++ % free.length];
    return { key: r.key, label: labels[r.key] ?? r.key, value: r.count, color: C_PIE[slot] };
  });
}

const POSTER_ROLE: Record<string, string> = {
  khach: 'Khách (tìm phòng)',
  chu_nha: 'Chủ nhà',
  moi_gioi: 'Môi giới',
};
const ACCOUNT_TYPE: Record<string, string> = { PERSONAL: 'Cá nhân', ORGANIZATION: 'Tổ chức' };
const LISTING_STATUS: Record<string, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đang hiển thị',
  rejected: 'Từ chối',
  expired: 'Hết hạn',
};
const LISTING_SOURCE: Record<string, string> = { user: 'Người dùng đăng', scraped: 'Thu thập (cào)' };
const ACTION: Record<string, string> = {
  view: 'Xem tin',
  search: 'Tìm kiếm',
  save: 'Quan tâm (lưu tin)',
  appointment: 'Đặt lịch hẹn',
  report: 'Báo cáo vi phạm',
};

function fmtDay(date: string) {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

function Delta({ current, previous }: { current: number; previous: number }) {
  if (current === 0 && previous === 0) {
    return <span className="text-slate-500">Không đổi so với kỳ trước (0)</span>;
  }
  if (previous === 0) {
    return <span className="text-slate-600">▲ Kỳ trước chưa có (0)</span>;
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return <span className="text-slate-600">Bằng kỳ trước ({nf.format(previous)})</span>;
  return (
    <span className="text-slate-600">
      {pct > 0 ? '▲' : '▼'} {pct > 0 ? '+' : ''}
      {pct}% so với kỳ trước ({nf.format(previous)})
    </span>
  );
}

function Kpi({
  label,
  value,
  color,
  current,
  previous,
  note,
}: {
  label: string;
  value: number;
  color: string;
  current: number;
  previous: number;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-xs font-medium text-slate-600">
        <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />
        {label}
      </p>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{nf.format(value)}</p>
      <p className="mt-1 text-xs">
        <Delta current={current} previous={previous} />
      </p>
      {note ? <p className="mt-1 text-xs text-slate-500">{note}</p> : null}
    </div>
  );
}

/** Thống kê tổng quan: người dùng đăng ký mới · tin đăng mới · người tương tác (ADMIN / MANAGER) */
export default async function AdminStatsPage({
  searchParams,
}: {
  searchParams?: { days?: string; from?: string; to?: string };
}) {
  const raw = Number(searchParams?.days) || 30;
  const days = DAY_OPTIONS.includes(raw) ? raw : 30;
  const rawFrom = searchParams?.from;
  const rawTo = searchParams?.to;
  const hasRange = rawFrom !== undefined || rawTo !== undefined;
  const rangeOk = Boolean(rawFrom && rawTo && ISO_DAY.test(rawFrom) && ISO_DAY.test(rawTo) && rawFrom <= rawTo);
  const rangeNote = hasRange && !rangeOk ? 'Khoảng ngày trên đường dẫn không hợp lệ — đang hiển thị 30 ngày gần nhất.' : null;
  const { stats, error } = await getAdminStatsOverviewAction(
    rangeOk ? { from: rawFrom as string, to: rawTo as string } : { days },
  );
  const custom = Boolean(stats?.window.custom);

  return (
    <section className="space-y-5">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Thống kê tổng quan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Người dùng đăng ký mới, tin đăng mới và số người tương tác
            {stats ? (
              <>
                {' '}
                ·{' '}
                {stats.window.days === 1
                  ? `${fmtDay(stats.window.from)} (giờ Việt Nam)`
                  : `${fmtDay(stats.window.from)} – ${fmtDay(stats.window.to)} (${stats.window.days} ngày, giờ Việt Nam)`}
              </>
            ) : null}
            .
          </p>
        </div>
        <StatsRangeFilter
          days={stats && !custom ? stats.window.days : days}
          from={custom ? stats?.window.from : undefined}
          to={custom ? stats?.window.to : undefined}
        />
      </header>

      {rangeNote ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{rangeNote}</p>
      ) : null}

      {error || !stats ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error ?? 'Không tải được thống kê.'}
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi
              label="Người dùng đăng ký mới"
              value={stats.newUsers.total}
              color={C_USERS}
              current={stats.newUsers.total}
              previous={stats.newUsers.previousTotal}
              note={`Tổng ${nf.format(stats.newUsers.allAccounts)} tài khoản · đã xác thực email: ${nf.format(stats.newUsers.emailVerified)}`}
            />
            <Kpi
              label="Tin đăng mới"
              value={stats.newListings.total}
              color={C_LISTINGS}
              current={stats.newListings.total}
              previous={stats.newListings.previousTotal}
              note="Không tính tin nháp"
            />
            <Kpi
              label="Người tương tác"
              value={stats.interactions.people}
              color={C_ACCOUNTS}
              current={stats.interactions.people}
              previous={stats.interactions.previousPeople}
              note={`${nf.format(stats.interactions.accounts)} có tài khoản · ${nf.format(stats.interactions.anonymous)} khách ẩn danh · ${nf.format(stats.interactions.events)} lượt`}
            />
          </div>

          <StatsBarChart
            title="Người dùng đăng ký mới theo ngày"
            series={[{ key: 'users', label: 'Đăng ký mới', color: C_USERS }]}
            points={stats.newUsers.byDay.map((d) => ({ date: d.date, values: [d.count] }))}
            emptyHint="Không có tài khoản nào đăng ký trong khoảng này. Thử chọn khoảng dài hơn."
          />

          <StatsBarChart
            title="Tin đăng mới theo ngày"
            series={[{ key: 'listings', label: 'Tin đăng mới', color: C_LISTINGS }]}
            points={stats.newListings.byDay.map((d) => ({ date: d.date, values: [d.count] }))}
            emptyHint="Không có tin đăng mới trong khoảng này. Thử chọn khoảng dài hơn."
          />

          <StatsBarChart
            title="Người tương tác theo ngày"
            subtitle="Số người khác nhau có ít nhất một thao tác trong ngày: xem tin, tìm kiếm, lưu tin, đặt lịch hẹn hoặc báo cáo."
            series={[
              { key: 'accounts', label: 'Có tài khoản', color: C_ACCOUNTS },
              { key: 'anonymous', label: 'Khách ẩn danh', color: C_ANON },
            ]}
            points={stats.interactions.byDay.map((d) => ({ date: d.date, values: [d.accounts, d.anonymous] }))}
            emptyHint="Chưa có tương tác nào trong khoảng này."
          />

          <div>
            <h2 className="mb-2 text-sm font-semibold text-slate-900">So với kỳ trước ({stats.window.days} ngày liền kề, từ {fmtDay(stats.window.prevFrom)})</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <StatsColumns
                title="Người đăng ký mới"
                color={C_USERS}
                rows={[
                  { label: 'Kỳ trước', value: stats.newUsers.previousTotal, color: C_PREV },
                  { label: 'Kỳ này', value: stats.newUsers.total },
                ]}
              />
              <StatsColumns
                title="Tin đăng mới"
                color={C_LISTINGS}
                rows={[
                  { label: 'Kỳ trước', value: stats.newListings.previousTotal, color: C_PREV },
                  { label: 'Kỳ này', value: stats.newListings.total },
                ]}
              />
              <StatsColumns
                title="Người tương tác"
                color={C_ACCOUNTS}
                rows={[
                  { label: 'Kỳ trước', value: stats.interactions.previousPeople, color: C_PREV },
                  { label: 'Kỳ này', value: stats.interactions.people },
                ]}
              />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <StatsDonut
              title="Người đăng ký mới theo vai trò"
              fallbackColor={C_USERS}
              rows={donutRows(stats.newUsers.byPosterRole, POSTER_ROLE, { khach: 0, chu_nha: 1, moi_gioi: 2 })}
            />
            <StatsDonut
              title="Người đăng ký mới theo loại tài khoản"
              fallbackColor={C_USERS}
              rows={donutRows(stats.newUsers.byAccountType, ACCOUNT_TYPE, { PERSONAL: 0, ORGANIZATION: 1 })}
            />
            <StatsDonut
              title="Tin đăng mới theo trạng thái"
              fallbackColor={C_LISTINGS}
              rows={donutRows(stats.newListings.byStatus, LISTING_STATUS, { approved: 0, pending: 1, rejected: 2, expired: 3 })}
            />
            <StatsDonut
              title="Tin đăng mới theo loại phòng"
              fallbackColor={C_LISTINGS}
              rows={donutRows(stats.newListings.byRoomType, {})}
            />
            <StatsDonut
              title="Tin đăng mới theo nguồn"
              fallbackColor={C_LISTINGS}
              rows={donutRows(stats.newListings.bySource, LISTING_SOURCE, { user: 0, scraped: 1 })}
            />
            <StatsDonut
              title="Người tương tác: có tài khoản / ẩn danh"
              fallbackColor={C_ACCOUNTS}
              rows={[
                { key: 'accounts', label: 'Có tài khoản', value: stats.interactions.accounts, color: C_ACCOUNTS },
                { key: 'anonymous', label: 'Khách ẩn danh', value: stats.interactions.anonymous, color: C_ANON },
              ]}
            />
          </div>

          <StatsColumns
            title="Tương tác theo loại thao tác"
            subtitle="Số lượt thao tác (dưới mỗi cột là số người khác nhau)"
            color={C_ACCOUNTS}
            height={180}
            rows={stats.interactions.byAction.map((r) => ({
              label: ACTION[r.kind] ?? r.kind,
              value: r.events,
              hint: `${nf.format(r.people)} người`,
            }))}
          />

          <p className="text-xs leading-relaxed text-slate-500">
            Kỳ trước là {stats.window.days} ngày liền kề phía trước khoảng đang chọn ({fmtDay(stats.window.prevFrom)} –{' '}
            {fmtDay(new Date(Date.parse(`${stats.window.from}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10))}).
            Khách chưa đăng nhập được đếm theo mã trình duyệt hoặc địa chỉ IP nên một người dùng nhiều thiết bị có thể
            được tính nhiều lần.
          </p>

          <div className="flex flex-wrap gap-2 text-sm">
            <Link href="/admin/listing-stats" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
              Thống kê xem &amp; quan tâm theo tin
            </Link>
            <Link href="/admin/users" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
              Tài khoản
            </Link>
            <Link href="/admin/listings" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
              Tin người dùng đăng
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
