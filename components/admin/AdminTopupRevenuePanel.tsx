'use client';

import type { TopupRevenue } from '@/app/actions/admin-topup.actions';
import { StatsRangeFilter } from '@/components/admin/StatsRangeFilter';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { formatDate, formatLand, formatVnd, TOPUP_TIER_LABELS, type TopupTier } from '@/lib/billing';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** Một chuỗi số liệu → một màu (teal của hệ thống); lưới / trục nhạt */
const BAR_COLOR = '#0d9488';
const GRID_COLOR = '#e2e8f0';
const AXIS_COLOR = '#94a3b8';

function compactVnd(v: number) {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  if (v >= 1_000) return `${(v / 1_000).toLocaleString('vi-VN', { maximumFractionDigits: 0 })}k`;
  return v.toLocaleString('vi-VN');
}

function bucketLabel(bucket: string, kind: 'day' | 'month', long = false) {
  const [y, m, d] = bucket.split('-');
  if (kind === 'month') return long ? `Tháng ${Number(m)}/${y}` : `${m}/${y}`;
  return long ? `${d}/${m}/${y}` : `${d}/${m}`;
}

function tierLabel(tier: string) {
  return TOPUP_TIER_LABELS[tier as TopupTier] ?? tier;
}

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', accent ? 'text-teal-800' : 'text-slate-900')}>
        {value}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p> : null}
    </div>
  );
}

type SeriesPoint = TopupRevenue['series'][number];

function RevenueTooltip({
  active,
  payload,
  bucket,
}: {
  active?: boolean;
  payload?: Array<{ payload: SeriesPoint }>;
  bucket: 'day' | 'month';
}) {
  const p = active ? payload?.[0]?.payload : null;
  if (!p) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{bucketLabel(p.bucket, bucket, true)}</p>
      <p className="mt-1 flex items-center gap-1.5 text-slate-700">
        <span className="inline-block h-2 w-2 rounded-sm" style={{ background: BAR_COLOR }} />
        Doanh thu: <strong className="tabular-nums">{formatVnd(p.revenueVnd)}</strong>
      </p>
      <p className="text-slate-600">
        {p.orders.toLocaleString('vi-VN')} đơn · {p.payers.toLocaleString('vi-VN')} người nạp
      </p>
    </div>
  );
}

export function AdminTopupRevenuePanel({
  revenue,
  from,
  to,
  forbidden,
  loadError,
}: {
  revenue: TopupRevenue | null;
  /** ISO đang lọc ('' = mặc định 30 ngày) */
  from: string;
  to: string;
  forbidden: boolean;
  loadError: string | null;
}) {
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [showSeriesTable, setShowSeriesTable] = useState(false);

  const t = revenue?.totals;
  const bucket = revenue?.bucket ?? 'day';
  const maxShare = Math.max(0, ...(revenue?.byPackage.map((p) => p.share) ?? []));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Doanh thu nạp LAND</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Chỉ tính đơn nạp <strong>thành công</strong> (đã cộng LAND), theo thời điểm cộng LAND. Mặc định 30 ngày gần
            nhất.
          </p>
        </div>
        <Link href="/admin/topup-orders?status=PAID" className="text-sm font-semibold text-teal-700 hover:underline">
          Đơn đã cộng LAND →
        </Link>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được xem doanh thu nạp LAND." />
      ) : (
        <NotificationBanner tone="error" message={rangeError || loadError} />
      )}

      <StatsRangeFilter
        basePath="/admin/topup-revenue"
        from={from}
        to={to}
        appliedFrom={revenue?.from}
        appliedTo={revenue?.to}
        onError={setRangeError}
      />

      {revenue && t ? (
        <>
          {/* ---------- Tổng quan ---------- */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi label="Doanh thu" value={formatVnd(t.revenueVnd)} sub="Tổng tiền nạp thành công" accent />
            <Kpi
              label="Số người nạp"
              value={t.payers.toLocaleString('vi-VN')}
              sub={`${t.newPayers.toLocaleString('vi-VN')} người nạp lần đầu`}
            />
            <Kpi
              label="Số giao dịch thành công"
              value={t.orders.toLocaleString('vi-VN')}
              sub={t.payers > 0 ? `TB ${(t.orders / t.payers).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} đơn/người` : undefined}
            />
            <Kpi label="Giá trị TB / đơn" value={formatVnd(t.avgOrderVnd)} />
            <Kpi
              label="LAND đã cộng"
              value={formatLand(t.totalLand)}
              sub={t.bonusLand > 0 ? `Gồm ${t.bonusLand.toLocaleString('vi-VN')} LAND tặng` : 'Không có LAND tặng'}
            />
          </section>

          {/* ---------- Biểu đồ theo ngày / tháng ---------- */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Doanh thu theo {bucket === 'month' ? 'tháng' : 'ngày'}
              </h2>
              <button
                type="button"
                onClick={() => setShowSeriesTable((v) => !v)}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                {showSeriesTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
              </button>
            </div>
            {t.orders === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">Chưa có giao dịch nạp thành công trong khoảng này.</p>
            ) : showSeriesTable ? (
              <div className="mt-3 max-h-[300px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">{bucket === 'month' ? 'Tháng' : 'Ngày'}</th>
                      <th className="px-3 py-2 text-right">Số đơn</th>
                      <th className="px-3 py-2 text-right">Người nạp</th>
                      <th className="px-3 py-2 text-right">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {revenue.series.map((p) => (
                      <tr key={p.bucket}>
                        <td className="px-3 py-1.5">{bucketLabel(p.bucket, bucket, true)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{p.orders.toLocaleString('vi-VN')}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{p.payers.toLocaleString('vi-VN')}</td>
                        <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{formatVnd(p.revenueVnd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-3 h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenue.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
                    <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                    <XAxis
                      dataKey="bucket"
                      tickFormatter={(v: string) => bucketLabel(v, bucket)}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      stroke={AXIS_COLOR}
                      tickLine={false}
                      minTickGap={12}
                    />
                    <YAxis
                      tickFormatter={(v: number) => compactVnd(v)}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      stroke={AXIS_COLOR}
                      tickLine={false}
                      axisLine={false}
                      width={52}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(13,148,136,0.08)' }}
                      content={<RevenueTooltip bucket={bucket} />}
                    />
                    <Bar dataKey="revenueVnd" name="Doanh thu" fill={BAR_COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* ---------- Theo gói nạp ---------- */}
          <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
              Doanh thu theo gói nạp
            </h2>
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Gói nạp</th>
                  <th className="px-4 py-2.5 text-right">Số người nạp</th>
                  <th className="px-4 py-2.5 text-right">Số đơn</th>
                  <th className="px-4 py-2.5 text-right">Doanh thu</th>
                  <th className="px-4 py-2.5">Tỷ trọng</th>
                  <th className="px-4 py-2.5 text-right">TB / đơn</th>
                  <th className="px-4 py-2.5 text-right">LAND đã cộng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {revenue.byPackage.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Chưa có gói nào được nạp thành công trong khoảng này.
                    </td>
                  </tr>
                ) : (
                  revenue.byPackage.map((p) => (
                    <tr key={p.packageId} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-slate-900">{p.packageName || `Gói #${p.packageId}`}</span>
                        <span
                          className={cn(
                            'ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            p.tier === 'NANG_CAO' ? 'bg-violet-50 text-violet-700' : 'bg-teal-50 text-teal-800',
                          )}
                        >
                          {tierLabel(p.tier)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {p.payers.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{p.orders.toLocaleString('vi-VN')}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-teal-800">
                        {formatVnd(p.revenueVnd)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${maxShare > 0 ? Math.max(2, (p.share / maxShare) * 100) : 0}%`,
                                background: BAR_COLOR,
                              }}
                            />
                          </div>
                          <span className="w-12 text-right text-xs tabular-nums text-slate-600">
                            {(p.share * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">{formatVnd(p.avgOrderVnd)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatLand(p.totalLand)}
                        {p.bonusLand > 0 ? (
                          <span className="block text-[11px] text-emerald-700">
                            gồm {p.bonusLand.toLocaleString('vi-VN')} tặng
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {revenue.byPackage.length > 0 ? (
                <tfoot className="border-t border-slate-200 bg-slate-50 text-sm font-semibold">
                  <tr>
                    <td className="px-4 py-2.5">Tổng cộng</td>
                    <td className="px-4 py-2.5 text-right tabular-nums" title="Người nạp nhiều gói chỉ tính 1 lần">
                      {t.payers.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{t.orders.toLocaleString('vi-VN')}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-teal-800">{formatVnd(t.revenueVnd)}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">100%</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatVnd(t.avgOrderVnd)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatLand(t.totalLand)}</td>
                  </tr>
                </tfoot>
              ) : null}
            </table>
            {revenue.byPackage.length > 1 ? (
              <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
                Một người nạp nhiều gói được tính ở từng gói, nhưng chỉ 1 lần ở dòng tổng.
              </p>
            ) : null}
          </section>

          {/* ---------- Người nạp nhiều nhất ---------- */}
          <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
              Top người nạp <span className="font-normal text-slate-500">· theo số tiền</span>
            </h2>
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Tài khoản</th>
                  <th className="px-4 py-2.5 text-right">Số đơn</th>
                  <th className="px-4 py-2.5 text-right">Đã nạp</th>
                  <th className="px-4 py-2.5 text-right">LAND nhận</th>
                  <th className="px-4 py-2.5">Lần nạp gần nhất</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {revenue.topPayers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Chưa có người nạp trong khoảng này.
                    </td>
                  </tr>
                ) : (
                  revenue.topPayers.map((u, i) => (
                    <tr key={u.accountId}>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{i + 1}</td>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/admin/land-wallets?id=${u.accountId}`}
                          className="font-medium text-teal-700 hover:underline"
                        >
                          {u.fullname || `#${u.accountId}`}
                        </Link>
                        <span className="block text-xs text-slate-500">
                          #{u.accountId} · {u.email || u.phone || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{u.orders.toLocaleString('vi-VN')}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-teal-800">
                        {formatVnd(u.revenueVnd)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatLand(u.totalLand)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                        {formatDate(u.lastPaidAt, true)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </>
      ) : null}
    </div>
  );
}
