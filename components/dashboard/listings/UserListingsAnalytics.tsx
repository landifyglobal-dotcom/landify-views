'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ListingThumb } from '@/components/dashboard/listings/ListingThumb';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MyListingEngagementStats } from '@/app/actions/user-listings.actions';
import { CAN_THO_WARDS_NEW } from '@/lib/can-tho-admin-units';

const DAY_OPTIONS = [7, 14, 30, 90] as const;

/** Tên xã / phường: ưu tiên theo mã (ward_id) của tin; không có thì theo tên đã lưu ("Ninh Kiều" → "Phường Ninh Kiều") */
const WARD_BY_ID = new Map<string, string>(CAN_THO_WARDS_NEW.map((w) => [w.id, w.fullName]));
const WARD_FULL_NAME = new Map<string, string>();
for (const w of CAN_THO_WARDS_NEW) {
  WARD_FULL_NAME.set(w.name, WARD_FULL_NAME.has(w.name) ? '' : w.fullName);
}
function wardLabel(wardId?: string | null, name?: string) {
  const byId = wardId ? WARD_BY_ID.get(String(wardId)) : undefined;
  if (byId) return byId;
  const n = (name || '').trim();
  if (!n) return 'Không rõ';
  return WARD_FULL_NAME.get(n) || n;
}

function formatNumber(n: number) {
  return (Number(n) || 0).toLocaleString('vi-VN');
}

function formatDayLabel(iso: string) {
  const [, m, d] = iso.split('-');
  if (!m || !d) return iso;
  return `${d}/${m}`;
}

function DeltaBadge({ pct }: { pct: number }) {
  const up = pct > 0;
  const down = pct < 0;
  const cls = up
    ? 'bg-emerald-50 text-emerald-700'
    : down
      ? 'bg-rose-50 text-rose-700'
      : 'bg-slate-100 text-slate-500';
  const arrow = up ? '▲' : down ? '▼' : '■';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {arrow} {Math.abs(pct)}%
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  delta,
  accent = 'blue',
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: number;
  accent?: 'blue' | 'amber' | 'emerald' | 'violet';
}) {
  const accentClass = {
    blue: 'text-teal-700',
    amber: 'text-amber-600',
    emerald: 'text-emerald-600',
    violet: 'text-violet-600',
  }[accent];
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {typeof delta === 'number' ? <DeltaBadge pct={delta} /> : null}
      </div>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${accentClass}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

function BucketBars({
  title,
  items,
  barClass = 'bg-teal-600/80',
  empty = 'Chưa có lượt xem trong kỳ',
}: {
  title: string;
  items: Array<{ label: string; count: number }>;
  barClass?: string;
  empty?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.slice(0, 6).map((item) => (
            <li key={`${title}-${item.label}`} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-700">{item.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                  {formatNumber(item.count)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${barClass}`}
                  style={{ width: `${Math.max(6, (item.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function UserListingsAnalytics({
  stats,
  days,
  error,
  dayLinkBase = '/dashboard/tin-dang?tab=thong-ke&days=',
  covers = {},
}: {
  stats: MyListingEngagementStats | null;
  days: number;
  error?: string | null;
  /** Tiền tố URL cho nút chọn khoảng ngày — nối trực tiếp với số ngày. */
  dayLinkBase?: string;
  /** listingId → ảnh đại diện (từ danh sách tin của người đăng) */
  covers?: Record<string, string | undefined>;
}) {
  // false: tin được xem nhiều nhất · true: tin mới đăng nhất (kèm lượt xem trong kỳ)
  const [showLatest, setShowLatest] = useState(false);
  const listItems = (showLatest ? stats?.latestListings : stats?.topListings) || [];

  const chartData = (stats?.series || []).map((p) => ({
    name: formatDayLabel(p.date),
    views: p.views,
    interest: p.interest,
  }));

  const hasAnyView = (stats?.summary.totalViews || 0) > 0 || (stats?.summary.totalViewsAllTime || 0) > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--dash-fg)]">Thống kê &amp; xu hướng</h2>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          {DAY_OPTIONS.map((d) => (
            <Link
              key={d}
              href={`${dayLinkBase}${d}`}
              scroll={false}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                days === d ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {d} ngày
            </Link>
          ))}
        </div>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Lượt xem (${days} ngày)`}
          value={formatNumber(stats?.summary.totalViews || 0)}
          delta={stats?.summary.viewsDeltaPct}
          hint={`Kỳ trước: ${formatNumber(stats?.summary.prevViews || 0)}`}
          accent="blue"
        />
        <StatCard
          label="Lượt xem tích lũy"
          value={formatNumber(stats?.summary.totalViewsAllTime || 0)}
          hint="Tổng toàn thời gian"
          accent="violet"
        />
        <StatCard
          label={`Lượt quan tâm (${days} ngày)`}
          value={formatNumber(stats?.summary.totalInterest || 0)}
          delta={stats?.summary.interestDeltaPct}
          hint={`Đã lưu — tổng: ${formatNumber(stats?.summary.totalInterestAllTime || 0)}`}
          accent="amber"
        />
        <StatCard
          label="Tin đang hiển thị"
          value={formatNumber(stats?.summary.activeListings || 0)}
          hint={`Trên tổng ${formatNumber(stats?.summary.totalListings || 0)} tin`}
          accent="emerald"
        />
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Xu hướng lượt xem &amp; quan tâm
          </h3>
          <p className="text-xs text-slate-500">Theo ngày ({days} ngày gần nhất)</p>
        </div>
        {hasAnyView ? (
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" minTickGap={16} />
                <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" width={40} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                  formatter={(v: number, name) => [
                    formatNumber(v),
                    name === 'views' ? 'Lượt xem' : 'Quan tâm',
                  ]}
                />
                <Legend
                  formatter={(value) => (value === 'views' ? 'Lượt xem' : 'Quan tâm')}
                  wrapperStyle={{ fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#viewsFill)"
                  dot={false}
                />
                <Line type="monotone" dataKey="interest" stroke="#f59e0b" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-[180px] flex-col items-center justify-center gap-1 text-center">
            <p className="text-sm font-medium text-slate-600">Chưa có lượt xem nào được ghi nhận</p>
            <p className="text-xs text-slate-400">
              Số liệu xuất hiện khi có người xem tin đăng công khai của bạn.
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <BucketBars
          title="Lượt xem theo loại phòng"
          items={(stats?.views.byRoomType || []).map((r) => ({
            label: r.roomTypeName || r.label || 'Không rõ',
            count: r.count,
          }))}
          barClass="bg-teal-600/80"
        />
        <BucketBars
          title="Lượt xem theo khoảng giá"
          items={(stats?.views.byPriceBand || []).map((r) => ({
            label: r.label || r.key || 'Không rõ',
            count: r.count,
          }))}
          barClass="bg-amber-500/80"
        />
        <BucketBars
          title="Lượt xem theo xã / phường"
          items={(stats?.views.byWard || []).map((r) => ({
            label: wardLabel(r.wardId, r.wardName || r.label),
            count: r.count,
          }))}
          barClass="bg-emerald-500/80"
        />
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
          {showLatest ? `Tin mới nhất — lượt xem (${days} ngày)` : `Tin được xem nhiều nhất (${days} ngày)`}
        </h3>
        <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={showLatest}
            onChange={(e) => setShowLatest(e.target.checked)}
            className="accent-teal-700"
          />
          Xem lượt xem của các tin mới nhất
        </label>
        {listItems.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            {showLatest ? 'Chưa có tin nào.' : 'Chưa có dữ liệu lượt xem trong kỳ.'}
          </p>
        ) : (
          <ol className="mt-3 divide-y divide-slate-100">
            {listItems.map((item, idx) => (
              <li key={item.listingId} className="flex items-center gap-3 py-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                  {idx + 1}
                </span>
                <ListingThumb
                  size="sm"
                  src={covers[String(item.listingId)]}
                  alt={item.title}
                  href={`/dashboard/tin-dang/${item.listingId}`}
                />
                <Link
                  href={`/dashboard/tin-dang/${item.listingId}`}
                  className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700 hover:text-teal-700"
                >
                  {item.title}
                </Link>
                {showLatest && item.createdAt ? (
                  <span className="hidden shrink-0 text-[11px] text-slate-400 sm:inline">
                    Đăng {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                ) : null}
                <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                  {formatNumber(item.views)} lượt
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
