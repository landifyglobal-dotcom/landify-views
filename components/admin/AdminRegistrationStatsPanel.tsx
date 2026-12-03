'use client';

import type { RegistrationBreakdown, RegistrationStats } from '@/app/actions/admin-stats.actions';
import { StatsRangeFilter } from '@/components/admin/StatsRangeFilter';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { formatDate, posterRoleLabel } from '@/lib/billing';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** Một chuỗi số liệu → một màu (teal của hệ thống); lưới / trục nhạt */
const BAR_COLOR = '#0d9488';
const GRID_COLOR = '#e2e8f0';
const AXIS_COLOR = '#94a3b8';

const PROVIDER_LABELS: Record<string, string> = { local: 'Email / SĐT', google: 'Google' };
const ACCOUNT_TYPE_LABELS: Record<string, string> = { PERSONAL: 'Cá nhân', ORGANIZATION: 'Tổ chức' };
const STATUS_LABELS: Record<string, string> = { ACTIVE: 'Hoạt động', INACTIVE: 'Ngưng hoạt động' };

const providerLabel = (k: string) => PROVIDER_LABELS[k] ?? (k || 'Khác');
const accountTypeLabel = (k: string) => ACCOUNT_TYPE_LABELS[k] ?? (k || 'Khác');
const statusLabel = (k: string) => STATUS_LABELS[k] ?? (k || 'Khác');

const pct = (part: number, whole: number) =>
  whole > 0 ? `${((part / whole) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%` : '—';

function bucketLabel(bucket: string, kind: 'day' | 'month', long = false) {
  const [y, m, d] = bucket.split('-');
  if (kind === 'month') return long ? `Tháng ${Number(m)}/${y}` : `${m}/${y}`;
  return long ? `${d}/${m}/${y}` : `${d}/${m}`;
}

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
  /** % thay đổi so kỳ trước (null = không so được) */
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
              trend > 0 ? 'bg-emerald-50 text-emerald-700' : trend < 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600',
            )}
            title="So với kỳ liền trước cùng độ dài"
          >
            {trend > 0 ? '▲' : trend < 0 ? '▼' : '■'} {Math.abs(trend).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%
          </span>
        ) : null}
      </div>
      {sub ? <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p> : null}
    </div>
  );
}

/** Phân bổ theo một chiều: thanh ngang một màu (độ lớn), kèm số & % */
function BreakdownCard({
  title,
  rows,
  total,
  label,
}: {
  title: string;
  rows: RegistrationBreakdown;
  total: number;
  label: (key: string) => string;
}) {
  const max = Math.max(0, ...rows.map((r) => r.count));
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-xs text-slate-400">Chưa có dữ liệu</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.key || 'empty'} className="text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium text-slate-700">{label(r.key)}</span>
                <span className="shrink-0 tabular-nums text-slate-600">
                  <strong className="text-slate-900">{r.count.toLocaleString('vi-VN')}</strong> · {pct(r.count, total)}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${max > 0 ? Math.max(2, (r.count / max) * 100) : 0}%`, background: BAR_COLOR }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type SeriesPoint = RegistrationStats['series'][number];

function RegistrationTooltip({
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
        Đăng ký mới: <strong className="tabular-nums">{p.count.toLocaleString('vi-VN')}</strong>
      </p>
      <p className="text-slate-600">Đã xác thực email: {p.verified.toLocaleString('vi-VN')}</p>
    </div>
  );
}

function Check({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="font-semibold text-emerald-700" aria-label="Có">
      ✓
    </span>
  ) : (
    <span className="text-slate-300" aria-label="Không">
      —
    </span>
  );
}

export function AdminRegistrationStatsPanel({
  stats,
  from,
  to,
  forbidden,
  loadError,
}: {
  stats: RegistrationStats | null;
  /** ISO đang lọc ('' = mặc định 30 ngày) */
  from: string;
  to: string;
  forbidden: boolean;
  loadError: string | null;
}) {
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [showSeriesTable, setShowSeriesTable] = useState(false);

  const t = stats?.totals;
  const bucket = stats?.bucket ?? 'day';
  const trend =
    t && t.previousNewUsers > 0 ? ((t.newUsers - t.previousNewUsers) / t.previousNewUsers) * 100 : null;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Thống kê người đăng ký</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Tài khoản mới theo thời điểm đăng ký, mức xác thực và chuyển đổi (đăng tin, nạp LAND). Mặc định 30 ngày gần
            nhất.
          </p>
        </div>
        <Link href="/admin/users" className="text-sm font-semibold text-teal-700 hover:underline">
          Quản lý tài khoản →
        </Link>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN / MANAGER được xem thống kê người dùng." />
      ) : (
        <NotificationBanner tone="error" message={rangeError || loadError} />
      )}

      <StatsRangeFilter
        basePath="/admin/registration-stats"
        from={from}
        to={to}
        appliedFrom={stats?.from}
        appliedTo={stats?.to}
        onError={setRangeError}
      />

      {stats && t ? (
        <>
          {/* ---------- Tổng quan ---------- */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi
              label="Đăng ký mới"
              value={t.newUsers.toLocaleString('vi-VN')}
              sub={`Kỳ trước: ${t.previousNewUsers.toLocaleString('vi-VN')}`}
              trend={trend}
              accent
            />
            <Kpi
              label="Tổng tài khoản"
              value={t.allTimeUsers.toLocaleString('vi-VN')}
              sub="Toàn hệ thống, mọi thời điểm"
            />
            <Kpi
              label="Đã xác thực email"
              value={t.verified.toLocaleString('vi-VN')}
              sub={`${pct(t.verified, t.newUsers)} người đăng ký mới`}
            />
            <Kpi
              label="Đã chọn vai trò đăng tin"
              value={t.posters.toLocaleString('vi-VN')}
              sub={`${pct(t.posters, t.newUsers)} · chủ nhà / môi giới / đang thuê`}
            />
            <Kpi
              label="Đã nạp LAND"
              value={t.paid.toLocaleString('vi-VN')}
              sub={`Tỷ lệ chuyển đổi ${pct(t.paid, t.newUsers)}`}
            />
          </section>

          {/* ---------- Biểu đồ theo ngày / tháng ---------- */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Người đăng ký mới theo {bucket === 'month' ? 'tháng' : 'ngày'}
              </h2>
              <button
                type="button"
                onClick={() => setShowSeriesTable((v) => !v)}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                {showSeriesTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
              </button>
            </div>
            {t.newUsers === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">Chưa có người đăng ký trong khoảng này.</p>
            ) : showSeriesTable ? (
              <div className="mt-3 max-h-[300px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">{bucket === 'month' ? 'Tháng' : 'Ngày'}</th>
                      <th className="px-3 py-2 text-right">Đăng ký mới</th>
                      <th className="px-3 py-2 text-right">Đã xác thực email</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.series.map((p) => (
                      <tr key={p.bucket}>
                        <td className="px-3 py-1.5">{bucketLabel(p.bucket, bucket, true)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                          {p.count.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{p.verified.toLocaleString('vi-VN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-3 h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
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
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      stroke={AXIS_COLOR}
                      tickLine={false}
                      axisLine={false}
                      width={36}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(13,148,136,0.08)' }}
                      content={<RegistrationTooltip bucket={bucket} />}
                    />
                    <Bar dataKey="count" name="Đăng ký mới" fill={BAR_COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* ---------- Phân bổ ---------- */}
          <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <BreakdownCard title="Nguồn đăng ký" rows={stats.byProvider} total={t.newUsers} label={providerLabel} />
            <BreakdownCard
              title="Loại tài khoản"
              rows={stats.byAccountType}
              total={t.newUsers}
              label={accountTypeLabel}
            />
            <BreakdownCard
              title="Vai trò đăng tin"
              rows={stats.byPosterRole}
              total={t.newUsers}
              label={(k) => posterRoleLabel(k)}
            />
            <BreakdownCard title="Trạng thái tài khoản" rows={stats.byStatus} total={t.newUsers} label={statusLabel} />
          </section>

          {/* ---------- Đăng ký gần nhất ---------- */}
          <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
              Người đăng ký gần nhất <span className="font-normal text-slate-500">· 10 tài khoản mới nhất trong khoảng</span>
            </h2>
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Tài khoản</th>
                  <th className="px-4 py-2.5">Nguồn</th>
                  <th className="px-4 py-2.5">Loại</th>
                  <th className="px-4 py-2.5">Vai trò</th>
                  <th className="px-4 py-2.5 text-center">Email xác thực</th>
                  <th className="px-4 py-2.5 text-center">Đã nạp LAND</th>
                  <th className="px-4 py-2.5">Đăng ký lúc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recent.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Chưa có người đăng ký trong khoảng này.
                    </td>
                  </tr>
                ) : (
                  stats.recent.map((u) => {
                    const contact = u.email || u.phone || '';
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <Link
                            href={contact ? `/admin/users?keyword=${encodeURIComponent(contact)}` : '/admin/users'}
                            className="font-medium text-teal-700 hover:underline"
                          >
                            {u.fullname || `#${u.id}`}
                          </Link>
                          <span className="block text-xs text-slate-500">
                            #{u.id} · {contact || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{providerLabel(u.authProvider)}</td>
                        <td className="px-4 py-2.5 text-slate-700">{accountTypeLabel(u.accountType)}</td>
                        <td className="px-4 py-2.5 text-slate-700">{posterRoleLabel(u.posterRole)}</td>
                        <td className="px-4 py-2.5 text-center">
                          <Check ok={u.verified} />
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <Check ok={u.paid} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                          {formatDate(u.createdAt, true)}
                          {u.status && u.status !== 'ACTIVE' ? (
                            <span className="ml-1.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                              {statusLabel(u.status)}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        </>
      ) : null}
    </div>
  );
}
