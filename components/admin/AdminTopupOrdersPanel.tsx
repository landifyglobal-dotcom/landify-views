'use client';

import {
  cancelTopupOrderAction,
  confirmTopupOrderAction,
  rejectTopupReviewAction,
  type TopupActionState,
  type TopupOrderStats,
} from '@/app/actions/admin-topup.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { ADMIN_BADGES_REFRESH_EVENT } from '@/components/notifications/NotificationsListPanel';
import {
  formatDate,
  formatLand,
  formatVnd,
  REVIEW_STATUS_LABELS,
  TOPUP_TIER_LABELS,
  topupOrderStatusLabel,
  type Pagination,
  type TopupOrder,
} from '@/lib/billing';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

const STATUS_TABS = [
  { id: 'REVIEW', label: 'Yêu cầu kiểm tra' },
  { id: 'PENDING', label: 'Chờ thanh toán' },
  { id: 'EXPIRED', label: 'Tự huỷ (quá hạn)' },
  { id: 'PAID', label: 'Đã cộng LAND' },
  { id: 'CANCELLED', label: 'Đã huỷ' },
  { id: '', label: 'Tất cả' },
] as const;

type ListParams = { status?: string; q?: string; page?: number; from?: string; to?: string };

function hrefWith(params: ListParams) {
  const qs = new URLSearchParams();
  qs.set('status', params.status ?? '');
  if (params.q) qs.set('q', params.q);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  return `/admin/topup-orders?${qs.toString()}`;
}

/** ISO → giá trị ô datetime-local (giờ máy người dùng) */
function toLocalInput(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Ô datetime-local → ISO; rỗng / sai → '' */
function fromLocalInput(value: string) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

const HOUR_MS = 60 * 60 * 1000;
const TIME_PRESETS = [
  { id: '12h', label: '12 giờ qua', hours: 12 },
  { id: '24h', label: '24 giờ qua', hours: 24 },
  { id: '7d', label: '7 ngày qua', hours: 24 * 7 },
  { id: '30d', label: '30 ngày qua', hours: 24 * 30 },
] as const;

function StatCard({
  label,
  value,
  sub,
  tone,
  href,
  active,
}: {
  label: string;
  value: number;
  sub?: string;
  tone: 'slate' | 'emerald' | 'sky' | 'violet' | 'amber' | 'rose';
  href: string;
  active?: boolean;
}) {
  const tones = {
    slate: 'text-slate-900',
    emerald: 'text-emerald-700',
    sky: 'text-sky-700',
    violet: 'text-violet-700',
    amber: 'text-amber-700',
    rose: 'text-rose-700',
  } as const;
  return (
    <Link
      href={href}
      className={cn(
        'rounded-xl border bg-white px-4 py-3 shadow-sm transition hover:border-teal-300 hover:shadow',
        active ? 'border-teal-600 ring-2 ring-teal-100' : 'border-slate-200',
      )}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', tones[tone])}>{value.toLocaleString('vi-VN')}</p>
      {sub ? <p className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</p> : null}
    </Link>
  );
}

function statusStyle(o: TopupOrder) {
  if (o.status === 'PAID') return 'bg-emerald-50 text-emerald-700';
  if (o.status === 'CANCELLED') return 'bg-slate-100 text-slate-500';
  return o.expired ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-700';
}

export function AdminTopupOrdersPanel({
  orders,
  pagination,
  status,
  search,
  from,
  to,
  stats,
  statsError,
  forbidden,
  loadError,
}: {
  orders: TopupOrder[];
  pagination: Pagination;
  status: string;
  search: string;
  /** ISO — khoảng thời gian tạo đơn đang tra cứu ('' = không lọc) */
  from: string;
  to: string;
  /** Thống kê theo [from, to); không lọc thời gian → 12 giờ gần nhất */
  stats: TopupOrderStats | null;
  statsError: string | null;
  forbidden: boolean;
  loadError: string | null;
}) {
  const router = useRouter();
  const [q, setQ] = useState(search);
  const [fromInput, setFromInput] = useState(() => toLocalInput(from));
  const [toInput, setToInput] = useState(() => toLocalInput(to));
  const hasRange = Boolean(from || to);
  const hasFilter = hasRange || Boolean(search);

  const lookup = (next: { q?: string; from?: string; to?: string }) =>
    router.push(hrefWith({ status, q: next.q ?? q.trim(), from: next.from ?? '', to: next.to ?? '' }));

  const applyPreset = (hours: number) => {
    const end = new Date();
    const start = new Date(end.getTime() - hours * HOUR_MS);
    setFromInput(toLocalInput(start.toISOString()));
    setToInput('');
    lookup({ from: start.toISOString(), to: '' });
  };

  const clearLookup = () => {
    setQ('');
    setFromInput('');
    setToInput('');
    router.push(hrefWith({ status }));
  };

  // Thẻ thống kê → lọc bảng theo đúng khoảng thời gian của thống kê
  const statHref = (s: string) => hrefWith({ status: s, q: search, from: stats?.from || from, to: hasRange ? to : '' });
  const statsRangeLabel = hasRange
    ? `${from ? formatDate(from, true) : '…'} → ${to ? formatDate(to, true) : 'hiện tại'}`
    : '12 giờ gần nhất';
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const disabled = forbidden || pending;

  const run = (fn: () => Promise<TopupActionState>) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      window.dispatchEvent(new Event(ADMIN_BADGES_REFRESH_EVENT));
      router.refresh();
    });
  };

  const confirmOrder = (o: TopupOrder) => {
    const note = window.prompt(
      `Xác nhận ĐÃ NHẬN ${formatVnd(o.priceVnd)} với nội dung ${o.code}?\n` +
        `Sẽ cộng ${formatLand(o.totalLand)} cho tài khoản #${o.accountId}.\n\nGhi chú (tuỳ chọn):`,
      '',
    );
    if (note === null) return;
    run(() => confirmTopupOrderAction(o.id, note));
  };

  const rejectReview = (o: TopupOrder) => {
    const note = window.prompt(
      `Từ chối yêu cầu kiểm tra đơn ${o.code}?\nLý do (bắt buộc, người dùng sẽ thấy):`,
      'Chưa thấy giao dịch tương ứng trong sao kê',
    );
    if (note === null) return;
    run(() => rejectTopupReviewAction(o.id, note));
  };

  const cancelOrder = (o: TopupOrder) => {
    const note = window.prompt(`Huỷ đơn ${o.code}? Lý do (tuỳ chọn):`, '');
    if (note === null) return;
    run(() => cancelTopupOrderAction(o.id, note));
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Đơn nạp LAND</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Đơn đúng mã & đủ tiền được <strong>SePay tự xác nhận</strong>; đơn chưa thanh toán tự huỷ khi quá hạn.
            Việc cần làm: tab <strong>Yêu cầu kiểm tra</strong> — đối chiếu sao kê / Giao dịch SePay rồi cộng LAND
            hoặc từ chối kèm lý do.
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/admin/topup-revenue" className="text-sm font-semibold text-teal-700 hover:underline">
            Doanh thu nạp LAND →
          </Link>
          <Link href="/admin/topup-packages" className="text-sm font-semibold text-teal-700 hover:underline">
            Gói nạp & khuyến mãi →
          </Link>
        </div>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được xử lý đơn nạp." />
      ) : (
        <NotificationBanner tone="error" message={error || loadError} />
      )}
      <ToastNotification message={toast} tone="success" title="Đơn nạp" />

      {/* ---------- Thống kê ---------- */}
      {!forbidden ? (
        <section className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Thống kê giao dịch · <span className="text-teal-700">{statsRangeLabel}</span>
            </h2>
            {stats ? (
              <p className="text-xs text-slate-500">
                Theo thời điểm tạo đơn · {formatDate(stats.from, true)} → {formatDate(stats.to, true)}
              </p>
            ) : null}
          </div>
          {stats ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <StatCard
                label="Tổng giao dịch"
                value={stats.total}
                sub={formatVnd(stats.totalVnd)}
                tone="slate"
                href={statHref('')}
                active={hasRange && status === ''}
              />
              <StatCard
                label="Đã cộng LAND"
                value={stats.paid}
                sub={`${formatVnd(stats.paidVnd)} · ${Math.round(stats.paidRate * 100)}%`}
                tone="emerald"
                href={statHref('PAID')}
                active={hasRange && status === 'PAID'}
              />
              <StatCard
                label="Chờ thanh toán"
                value={stats.pending}
                sub={formatVnd(stats.pendingVnd)}
                tone="sky"
                href={statHref('PENDING')}
                active={hasRange && status === 'PENDING'}
              />
              <StatCard
                label="Yêu cầu kiểm tra"
                value={stats.reviewRequested}
                sub="Cần đối chiếu sao kê"
                tone="violet"
                href={statHref('REVIEW')}
                active={hasRange && status === 'REVIEW'}
              />
              <StatCard
                label="Tự huỷ (quá hạn)"
                value={stats.expired}
                tone="amber"
                href={statHref('EXPIRED')}
                active={hasRange && status === 'EXPIRED'}
              />
              <StatCard
                label="Đã huỷ"
                value={stats.cancelled}
                tone="rose"
                href={statHref('CANCELLED')}
                active={hasRange && status === 'CANCELLED'}
              />
            </div>
          ) : (
            <NotificationBanner tone="info" message={statsError || 'Chưa có dữ liệu thống kê.'} />
          )}
          {stats && stats.paidLand > 0 ? (
            <p className="text-xs text-slate-500">
              Đã cộng tổng <strong className="text-teal-800">{formatLand(stats.paidLand)}</strong> cho người dùng
              trong khoảng này.
            </p>
          ) : null}
        </section>
      ) : null}

      {/* ---------- Tra cứu giao dịch ---------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Tra cứu giao dịch</h2>
          {hasFilter ? (
            <button
              type="button"
              onClick={clearLookup}
              className="text-xs font-semibold text-slate-500 hover:text-rose-700 hover:underline"
            >
              Xoá bộ lọc
            </button>
          ) : null}
        </div>
        <form
          className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            const f = fromLocalInput(fromInput);
            const t = fromLocalInput(toInput);
            if (f && t && f >= t) {
              setError('Thời điểm "Từ" phải trước "Đến".');
              return;
            }
            setError(null);
            lookup({ q: q.trim(), from: f, to: t });
          }}
        >
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">Từ khoá</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Mã đơn (NAP…), email, SĐT, tên, ID tài khoản"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">Từ (tạo đơn)</span>
            <input
              type="datetime-local"
              value={fromInput}
              max={toInput || undefined}
              onChange={(e) => setFromInput(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">Đến</span>
            <input
              type="datetime-local"
              value={toInput}
              min={fromInput || undefined}
              onChange={(e) => setToInput(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </label>
          <button
            type="submit"
            className="h-10 rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Tra cứu
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Nhanh:</span>
          {TIME_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.hours)}
              className="rounded-full border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              {p.label}
            </button>
          ))}
          {hasFilter ? (
            <span className="ml-auto text-slate-500">
              Đang lọc{search ? <> · từ khoá “{search}”</> : null}
              {hasRange ? <> · {statsRangeLabel}</> : null} · {pagination.total.toLocaleString('vi-VN')} đơn
            </span>
          ) : null}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((t) => (
          <Link
            key={t.id || 'all'}
            href={hrefWith({ status: t.id, q: search, from, to })}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-sm font-semibold',
              t.id === status
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Mã đơn</th>
              <th className="px-4 py-2.5">Tài khoản</th>
              <th className="px-4 py-2.5">Gói</th>
              <th className="px-4 py-2.5 text-right">Số tiền</th>
              <th className="px-4 py-2.5 text-right">LAND cộng</th>
              <th className="px-4 py-2.5">Thời gian</th>
              <th className="px-4 py-2.5">Trạng thái</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  Không có đơn nạp.
                </td>
              </tr>
            ) : (
              orders.map((o) => {
                const bonus = o.bonusLand + o.campaignBonusLand;
                return (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{o.code}</td>
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/admin/land-wallets?id=${o.accountId}`}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {o.account?.fullname || `#${o.accountId}`}
                      </Link>
                      <span className="block text-xs text-slate-500">
                        #{o.accountId} · {o.account?.email || o.account?.phone || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {o.packageName}
                      <span className="block text-xs text-slate-500">{TOPUP_TIER_LABELS[o.tier]}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatVnd(o.priceVnd)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="font-semibold tabular-nums text-teal-800">{formatLand(o.totalLand)}</span>
                      {bonus > 0 ? (
                        <span className="block text-xs text-emerald-700">
                          gốc {o.landAmount.toLocaleString('vi-VN')} + tặng {bonus.toLocaleString('vi-VN')}
                          {o.campaignName ? ` (${o.campaignName})` : ''}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                      Tạo {formatDate(o.createdAt, true)}
                      <span className="block">
                        {o.status === 'PENDING'
                          ? `Hạn ${formatDate(o.expiresAt, true)}`
                          : `Xử lý ${formatDate(o.handledAt, true)}${o.handledBy ? ` · #${o.handledBy}` : ''}`}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', statusStyle(o))}>
                        {topupOrderStatusLabel(o)}
                      </span>
                      {o.note ? <span className="mt-1 block max-w-[180px] text-xs text-slate-500">{o.note}</span> : null}
                      {o.reviewStatus !== 'NONE' ? (
                        <div
                          className={cn(
                            'mt-2 max-w-[260px] space-y-0.5 rounded-lg border px-2 py-1.5 text-xs',
                            o.reviewStatus === 'REQUESTED'
                              ? 'border-sky-200 bg-sky-50 text-sky-900'
                              : o.reviewStatus === 'REJECTED'
                                ? 'border-rose-200 bg-rose-50 text-rose-900'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-900',
                          )}
                        >
                          <p className="font-semibold">
                            {REVIEW_STATUS_LABELS[o.reviewStatus]} · {formatDate(o.reviewRequestedAt, true)}
                          </p>
                          {o.reviewReference ? <p>Mã GD: <span className="font-mono">{o.reviewReference}</span></p> : null}
                          {o.reviewPaidAmount ? (
                            <p className={cn(o.reviewPaidAmount < o.priceVnd && 'font-semibold text-rose-700')}>
                              Khai đã chuyển: {formatVnd(o.reviewPaidAmount)}
                            </p>
                          ) : null}
                          {o.reviewMessage ? <p className="italic">“{o.reviewMessage}”</p> : null}
                          {o.reviewProofUrl ? (
                            <a href={o.reviewProofUrl} target="_blank" rel="noreferrer" className="inline-block">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={o.reviewProofUrl}
                                alt="Biên lai"
                                className="mt-1 h-16 w-16 rounded border border-slate-200 object-cover"
                              />
                            </a>
                          ) : null}
                          {o.reviewResponse ? <p>Phản hồi: {o.reviewResponse}</p> : null}
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {o.status !== 'PAID' ? (
                        <div className="flex flex-col items-end gap-1">
                          {/* Đơn tự huỷ / bị huỷ vẫn xác nhận được khi đã đối chiếu đúng tiền về */}
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => confirmOrder(o)}
                            className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                          >
                            {o.reviewStatus === 'REQUESTED' ? 'Đã nhận đúng tiền · cộng LAND' : 'Đã nhận tiền'}
                          </button>
                          {o.reviewStatus === 'REQUESTED' ? (
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => rejectReview(o)}
                              className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              Từ chối
                            </button>
                          ) : null}
                          {o.status === 'PENDING' && !o.expired ? (
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => cancelOrder(o)}
                              className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              Huỷ
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {pagination.totalPages > 1 ? (
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-2 text-sm">
            <Link
              href={hrefWith({ status, q: search, from, to, page: Math.max(1, pagination.page - 1) })}
              className={cn('text-teal-700 hover:underline', pagination.page <= 1 && 'pointer-events-none opacity-40')}
            >
              ← Trước
            </Link>
            <span className="text-slate-500">
              {pagination.page}/{pagination.totalPages} · {pagination.total} đơn
            </span>
            <Link
              href={hrefWith({ status, q: search, from, to, page: Math.min(pagination.totalPages, pagination.page + 1) })}
              className={cn(
                'text-teal-700 hover:underline',
                pagination.page >= pagination.totalPages && 'pointer-events-none opacity-40',
              )}
            >
              Sau →
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
