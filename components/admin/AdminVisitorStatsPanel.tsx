'use client';

import type { VisitorDeviceType, VisitorStats } from '@/app/actions/admin-stats.actions';
import { StatsRangeFilter } from '@/components/admin/StatsRangeFilter';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { cn } from '@/lib/cn';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** 2 chuỗi: khách mới (teal) / khách quay lại (amber) — đã kiểm tra phân biệt màu (kể cả mù màu) */
const NEW_COLOR = '#0d9488';
const RETURNING_COLOR = '#f59e0b';
const GRID_COLOR = '#e2e8f0';
const AXIS_COLOR = '#94a3b8';

const DEVICE_LABEL: Record<VisitorDeviceType, string> = {
  mobile: 'Điện thoại',
  tablet: 'Máy tính bảng',
  desktop: 'Máy tính',
};
const DEVICE_ICON: Record<VisitorDeviceType, string> = { mobile: '📱', tablet: '📲', desktop: '💻' };

const nf = (n: number) => n.toLocaleString('vi-VN');
const pct = (part: number, whole: number) =>
  whole > 0 ? `${((part / whole) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%` : '—';
const dayLabel = (day: string, long = false) => {
  const [y, m, d] = day.split('-');
  return long ? `${d}/${m}/${y}` : `${d}/${m}`;
};
/** YYYY-MM-DD (giờ VN) → ISO để hiển thị "Khoảng đang xem" của bộ lọc */
const vnIso = (day: string, endOfDay = false) =>
  day ? new Date(`${day}T${endOfDay ? '23:59:59' : '00:00:00'}+07:00`).toISOString() : undefined;

function Kpi({
  label,
  value,
  sub,
  trend,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  trend?: number | null;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <p className={cn('text-2xl font-bold tabular-nums', accent ? 'text-teal-800' : 'text-slate-900')}>{value}</p>
        {trend != null ? (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
              trend > 0
                ? 'bg-emerald-50 text-emerald-700'
                : trend < 0
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-slate-100 text-slate-600',
            )}
            title="So với kỳ liền trước cùng độ dài"
          >
            {trend > 0 ? '▲' : trend < 0 ? '▼' : '■'}{' '}
            {Math.abs(trend).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%
          </span>
        ) : null}
      </div>
      {sub ? <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p> : null}
    </div>
  );
}

type Point = VisitorStats['series'][number];

function SeriesTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: Point }> }) {
  const p = active ? payload?.[0]?.payload : null;
  if (!p) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{dayLabel(p.day, true)}</p>
      <p className="mt-1 text-slate-700">
        Khách truy cập: <strong className="tabular-nums">{nf(p.visitors)}</strong>
      </p>
      <p className="flex items-center gap-1.5 text-slate-700">
        <span className="inline-block h-2 w-2 rounded-sm" style={{ background: NEW_COLOR }} />
        Khách mới: <strong className="tabular-nums">{nf(p.newVisitors)}</strong>
      </p>
      <p className="flex items-center gap-1.5 text-slate-700">
        <span className="inline-block h-2 w-2 rounded-sm" style={{ background: RETURNING_COLOR }} />
        Quay lại: <strong className="tabular-nums">{nf(p.visitors - p.newVisitors)}</strong>
      </p>
    </div>
  );
}

function BreakdownCard({
  title,
  hint,
  rows,
}: {
  title: string;
  hint: string;
  rows: Array<{ key: string; total: number; fresh: number }>;
}) {
  const sum = rows.reduce((s, r) => s + r.total, 0);
  const max = Math.max(0, ...rows.map((r) => r.total));
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="text-[11px] text-slate-500">{hint}</p>
      {sum === 0 ? (
        <p className="mt-3 text-xs text-slate-400">Chưa có dữ liệu</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.key} className="text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium text-slate-700">{r.key}</span>
                <span className="shrink-0 tabular-nums text-slate-600">
                  <strong className="text-slate-900">{nf(r.total)}</strong> · {pct(r.total, sum)}
                  <span className="text-slate-400"> · mới {nf(r.fresh)}</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${max > 0 ? Math.max(2, (r.total / max) * 100) : 0}%`, background: NEW_COLOR }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Thống kê khách truy cập (không đăng nhập): mỗi thiết bị tính 1 lần / ngày (giờ VN);
 * "khách mới" = thiết bị ghé lần đầu. Mặc định 30 ngày gần nhất.
 */
export function AdminVisitorStatsPanel({
  stats,
  from,
  to,
  forbidden,
  loadError,
}: {
  stats: VisitorStats | null;
  from: string;
  to: string;
  forbidden: boolean;
  loadError: string | null;
}) {
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  const t = stats?.totals;
  const trend = t && t.previousVisitors > 0 ? ((t.visitors - t.previousVisitors) / t.previousVisitors) * 100 : null;
  const newTrend =
    t && t.previousNewVisitors > 0 ? ((t.newVisitors - t.previousNewVisitors) / t.previousNewVisitors) * 100 : null;
  const chartData = (stats?.series ?? []).map((p) => ({ ...p, returning: Math.max(0, p.visitors - p.newVisitors) }));

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Khách truy cập</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Người xem website khi <b>chưa đăng nhập</b>. Mỗi thiết bị tính 1 lần / ngày (giờ Việt Nam); “khách mới” là
          thiết bị ghé lần đầu. Đã loại bot / công cụ tự động. Mặc định 30 ngày gần nhất.
        </p>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN / MANAGER được xem thống kê." />
      ) : (
        <NotificationBanner tone="error" message={rangeError || loadError} />
      )}

      <StatsRangeFilter
        basePath="/admin/visitor-stats"
        from={from}
        to={to}
        appliedFrom={vnIso(stats?.fromDay ?? '')}
        appliedTo={vnIso(stats?.toDay ?? '', true)}
        onError={setRangeError}
      />

      {stats && t ? (
        <>
          {/* Hôm nay — luôn hiển thị, không phụ thuộc khoảng lọc */}
          <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3">
            <p className="text-sm font-semibold text-teal-900">Hôm nay</p>
            <p className="text-sm text-slate-700">
              <strong className="text-lg tabular-nums text-slate-900">{nf(stats.today.visitors)}</strong> khách truy cập
            </p>
            <p className="text-sm text-slate-700">
              <strong className="text-lg tabular-nums text-teal-800">{nf(stats.today.newVisitors)}</strong> khách mới
            </p>
            <p className="text-sm text-slate-700">
              <strong className="text-lg tabular-nums text-slate-900">
                {nf(Math.max(0, stats.today.visitors - stats.today.newVisitors))}
              </strong>{' '}
              quay lại
            </p>
          </section>

          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi
              label="Khách truy cập"
              value={nf(t.visitors)}
              sub={`Kỳ trước: ${nf(t.previousVisitors)} · lượt thiết bị / ngày`}
              trend={trend}
              accent
            />
            <Kpi
              label="Khách mới"
              value={nf(t.newVisitors)}
              sub={`${pct(t.newVisitors, t.visitors)} tổng · kỳ trước ${nf(t.previousNewVisitors)}`}
              trend={newTrend}
            />
            <Kpi label="Khách quay lại" value={nf(t.returningVisitors)} sub={pct(t.returningVisitors, t.visitors)} />
            <Kpi label="Trung bình / ngày" value={t.avgPerDay.toLocaleString('vi-VN')} sub={`${stats.days} ngày`} />
            <Kpi label="Thiết bị đã ghé" value={nf(t.allTimeDevices)} sub="Mọi thời điểm (lưu tối đa 400 ngày)" />
          </section>

          {/* Theo ngày: cột chồng khách mới + quay lại = tổng khách */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Khách truy cập theo ngày</h2>
              <button
                type="button"
                onClick={() => setShowTable((v) => !v)}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                {showTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
              </button>
            </div>
            {t.visitors === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">Chưa có khách truy cập trong khoảng này.</p>
            ) : showTable ? (
              <div className="mt-3 max-h-[320px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Ngày</th>
                      <th className="px-3 py-2 text-right">Khách truy cập</th>
                      <th className="px-3 py-2 text-right">Khách mới</th>
                      <th className="px-3 py-2 text-right">Quay lại</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...stats.series].reverse().map((p) => (
                      <tr key={p.day}>
                        <td className="px-3 py-1.5">{dayLabel(p.day, true)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{nf(p.visitors)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{nf(p.newVisitors)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{nf(p.visitors - p.newVisitors)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-3 h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
                    <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                    <XAxis
                      dataKey="day"
                      tickFormatter={(v: string) => dayLabel(v)}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      stroke={AXIS_COLOR}
                      tickLine={false}
                      minTickGap={12}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      stroke={AXIS_COLOR}
                      tickLine={false}
                      axisLine={false}
                      width={36}
                    />
                    <Tooltip cursor={{ fill: 'rgba(13,148,136,0.08)' }} content={<SeriesTooltip />} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      height={24}
                      iconType="square"
                      iconSize={8}
                      wrapperStyle={{ fontSize: 11, color: '#475569' }}
                    />
                    <Bar
                      dataKey="newVisitors"
                      name="Khách mới"
                      stackId="v"
                      fill={NEW_COLOR}
                      stroke="#fff"
                      strokeWidth={1}
                      maxBarSize={36}
                    />
                    <Bar
                      dataKey="returning"
                      name="Quay lại"
                      stackId="v"
                      fill={RETURNING_COLOR}
                      stroke="#fff"
                      strokeWidth={1}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Theo thiết bị */}
          <section className="grid gap-3 sm:grid-cols-3">
            {stats.byDeviceType.map((d) => (
              <div key={d.key} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-medium text-slate-500">
                  <span aria-hidden className="mr-1">
                    {DEVICE_ICON[d.key]}
                  </span>
                  {DEVICE_LABEL[d.key]}
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                  {nf(d.visitors)}
                  <span className="ml-1.5 text-xs font-medium text-slate-500">{pct(d.visitors, t.visitors)}</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Khách mới <strong className="text-teal-800">{nf(d.newVisitors)}</strong> · quay lại{' '}
                  {nf(Math.max(0, d.visitors - d.newVisitors))}
                </p>
              </div>
            ))}
          </section>

          <section className="grid gap-3 lg:grid-cols-2">
            <BreakdownCard
              title="Hệ điều hành"
              hint="Thiết bị ghé trong khoảng · “mới” = ghé lần đầu trong khoảng"
              rows={stats.byOs.map((r) => ({ key: r.key, total: r.devices, fresh: r.newDevices }))}
            />
            <BreakdownCard
              title="Trình duyệt / ứng dụng"
              hint="Gồm trình duyệt trong Zalo, Facebook"
              rows={stats.byBrowser.map((r) => ({ key: r.key, total: r.devices, fresh: r.newDevices }))}
            />
          </section>
        </>
      ) : null}
    </div>
  );
}
