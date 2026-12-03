'use client';

import { adjustLandAction } from '@/app/actions/admin-billing.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  describeEntitlement,
  formatDate,
  formatLand,
  LAND_TX_LABELS,
  PACKAGE_GROUP_LABELS,
  posterRoleLabel,
  type AccountBilling,
  type Pagination,
  type WalletRow,
} from '@/lib/billing';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50';

function hrefWith(params: { q?: string; page?: number; id?: number | null }) {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.id) qs.set('id', String(params.id));
  const s = qs.toString();
  return `/admin/land-wallets${s ? `?${s}` : ''}`;
}

function AdjustForm({
  accountId,
  balance,
  landVndRate,
  transferContent,
  disabled,
  onDone,
}: {
  accountId: number;
  balance: number;
  landVndRate: number;
  transferContent: string;
  disabled: boolean;
  onDone: (message: string) => void;
}) {
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'TOPUP' | 'ADJUST'>('ADJUST');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const n = Math.trunc(Number(amount) || 0);
  const negative = n < 0;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (n === 0) {
          setError('Nhập số LAND khác 0.');
          return;
        }
        const verb = n > 0 ? `cộng ${n.toLocaleString('vi-VN')}` : `trừ ${(-n).toLocaleString('vi-VN')}`;
        if (!confirm(`Xác nhận ${verb} LAND cho tài khoản #${accountId}?`)) return;
        setError(null);
        startTransition(async () => {
          const result = await adjustLandAction(accountId, { amount: n, type, note });
          if (result.error) {
            setError(result.error);
            return;
          }
          setAmount('');
          setNote('');
          onDone(result.message ?? 'Đã cập nhật.');
        });
      }}
    >
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Nạp theo gói được xử lý ở trang{' '}
        <a href="/admin/topup-orders" className="font-semibold underline">
          Đơn nạp LAND
        </a>
        . Chỉ dùng form này khi cần điều chỉnh thủ công (bù, hoàn, chuyển khoản không theo đơn — nội dung
        thường gặp: <code className="rounded bg-white px-1 font-mono">{transferContent}</code>).
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium text-slate-700">Số LAND (âm = trừ)</span>
          <input
            type="number"
            value={amount}
            disabled={disabled || pending}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="100"
            className={cn(inputClass, 'font-mono')}
          />
          {n !== 0 ? (
            <span className="block text-xs text-slate-500">
              ≈ {Math.abs(n * landVndRate).toLocaleString('vi-VN')} ₫ · số dư sau:{' '}
              <strong className={cn(balance + n < 0 && 'text-rose-700')}>
                {formatLand(balance + n)}
              </strong>
            </span>
          ) : null}
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium text-slate-700">Loại</span>
          <select
            value={negative ? 'ADJUST' : type}
            disabled={disabled || pending || negative}
            onChange={(e) => setType(e.target.value as 'TOPUP' | 'ADJUST')}
            className={inputClass}
          >
            <option value="TOPUP">Nạp (đã nhận CK)</option>
            <option value="ADJUST">Điều chỉnh</option>
          </select>
        </label>
      </div>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-slate-700">Ghi chú</span>
        <input
          value={note}
          maxLength={500}
          disabled={disabled || pending}
          onChange={(e) => setNote(e.target.value)}
          placeholder="VD: CK Vietcombank 29/11, 100.000đ"
          className={inputClass}
        />
      </label>
      {error ? <p className="text-xs text-rose-700">{error}</p> : null}
      <button
        type="submit"
        disabled={disabled || pending || n === 0}
        className={cn(
          'rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50',
          negative ? 'bg-rose-700 hover:bg-rose-800' : 'bg-teal-700 hover:bg-teal-800',
        )}
      >
        {pending ? 'Đang lưu…' : negative ? 'Trừ LAND' : 'Cộng LAND'}
      </button>
    </form>
  );
}

export function AdminLandWalletsPanel({
  rows,
  pagination,
  search,
  selectedId,
  detail,
  detailError,
  forbidden,
  loadError,
  landVndRate,
}: {
  rows: WalletRow[];
  pagination: Pagination;
  search: string;
  selectedId: number | null;
  detail: AccountBilling | null;
  detailError: string | null;
  forbidden: boolean;
  loadError: string | null;
  landVndRate: number;
}) {
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const [q, setQ] = useState(search);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Ví LAND & giao dịch</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Số dư, lịch sử LAND và gói đã mua theo tài khoản · điều chỉnh thủ công khi cần
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          1 LAND = <strong className="text-slate-900">{landVndRate.toLocaleString('vi-VN')} ₫</strong>
        </div>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được quản lý ví LAND." />
      ) : (
        <NotificationBanner tone="error" message={loadError} />
      )}
      <ToastNotification message={toast} tone="success" title="Ví LAND" />

      <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <form
            className="flex gap-2 border-b border-slate-100 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(hrefWith({ q: q.trim() }));
            }}
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tên, email, SĐT, mã định danh, ID…"
              className={inputClass}
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Tìm
            </button>
          </form>
          <ul className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-slate-500">Không có tài khoản phù hợp.</li>
            ) : (
              rows.map((r) => (
                <li key={r.accountId}>
                  <Link
                    href={hrefWith({ q: search, page: pagination.page, id: r.accountId })}
                    className={cn(
                      'flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition',
                      r.accountId === selectedId ? 'bg-teal-50' : 'hover:bg-slate-50',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-slate-900">
                        {r.fullname || '(chưa đặt tên)'}{' '}
                        <span className="font-normal text-slate-400">#{r.accountId}</span>
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {posterRoleLabel(r.posterRole)} · {r.email || r.phone || '—'}
                      </span>
                    </span>
                    <span className="shrink-0 text-right font-semibold tabular-nums text-teal-800">
                      {formatLand(r.balance)}
                    </span>
                  </Link>
                </li>
              ))
            )}
          </ul>
          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-600">
              <Link
                href={hrefWith({ q: search, page: Math.max(1, pagination.page - 1), id: selectedId })}
                className={cn('hover:underline', pagination.page <= 1 && 'pointer-events-none opacity-40')}
              >
                ← Trước
              </Link>
              <span>
                {pagination.page}/{pagination.totalPages} · {pagination.total} tài khoản
              </span>
              <Link
                href={hrefWith({
                  q: search,
                  page: Math.min(pagination.totalPages, pagination.page + 1),
                  id: selectedId,
                })}
                className={cn(
                  'hover:underline',
                  pagination.page >= pagination.totalPages && 'pointer-events-none opacity-40',
                )}
              >
                Sau →
              </Link>
            </div>
          ) : null}
        </section>

        <section className="space-y-4">
          {!selectedId ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Chọn một tài khoản để xem ví và cộng LAND.
            </div>
          ) : detailError || !detail ? (
            <NotificationBanner tone="error" message={detailError || 'Không tải được ví.'} />
          ) : (
            <>
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {detail.account.fullname} <span className="font-normal text-slate-400">#{detail.account.id}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {posterRoleLabel(detail.account.posterRole)} · nhóm gói{' '}
                    {PACKAGE_GROUP_LABELS[detail.entitlement.group]} ·{' '}
                    {detail.account.email || detail.account.phone || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Số dư</p>
                  <p className="text-2xl font-bold text-teal-800">{formatLand(detail.wallet.balance)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Đã nạp / đã dùng</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {formatLand(detail.wallet.totalTopup)} / {formatLand(detail.wallet.totalSpent)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Quyền đăng tin</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {describeEntitlement(detail.entitlement)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-semibold text-slate-900">Cộng / trừ LAND</h2>
                <AdjustForm
                  key={detail.account.id}
                  accountId={detail.account.id}
                  balance={detail.wallet.balance}
                  landVndRate={landVndRate}
                  transferContent={detail.transferContent}
                  disabled={forbidden}
                  onDone={(message) => {
                    setToast(message);
                    router.refresh();
                  }}
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <h2 className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">
                  Giao dịch gần đây
                </h2>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {detail.transactions.length === 0 ? (
                      <tr>
                        <td className="px-4 py-6 text-center text-slate-500">Chưa có giao dịch.</td>
                      </tr>
                    ) : (
                      detail.transactions.map((t) => (
                        <tr key={t.id}>
                          <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">
                            {formatDate(t.createdAt, true)}
                          </td>
                          <td className="px-4 py-2">
                            <span className="font-medium text-slate-800">{LAND_TX_LABELS[t.type] ?? t.type}</span>
                            {t.note ? <span className="block text-xs text-slate-500">{t.note}</span> : null}
                            {t.createdBy ? (
                              <span className="block text-[11px] text-slate-400">bởi admin #{t.createdBy}</span>
                            ) : null}
                          </td>
                          <td
                            className={cn(
                              'whitespace-nowrap px-4 py-2 text-right font-semibold tabular-nums',
                              t.amount >= 0 ? 'text-emerald-700' : 'text-rose-700',
                            )}
                          >
                            {t.amount >= 0 ? '+' : ''}
                            {t.amount.toLocaleString('vi-VN')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2 text-right text-xs tabular-nums text-slate-500">
                            còn {t.balanceAfter.toLocaleString('vi-VN')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <h2 className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">
                  Gói đã mua
                </h2>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {detail.subscriptions.length === 0 ? (
                      <tr>
                        <td className="px-4 py-6 text-center text-slate-500">Chưa mua gói nào.</td>
                      </tr>
                    ) : (
                      detail.subscriptions.map((s) => {
                        const live = s.expiresAt ? new Date(s.expiresAt).getTime() > Date.now() : false;
                        return (
                          <tr key={s.id}>
                            <td className="px-4 py-2 font-medium text-slate-800">
                              {s.packageName ?? `Gói #${s.packageId}`}
                              <span className="block text-xs font-normal text-slate-500">
                                {PACKAGE_GROUP_LABELS[s.targetRole]} · {s.maxListings} tin ·{' '}
                                {formatLand(s.priceLand)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-600">
                              {formatDate(s.startsAt)} → {formatDate(s.expiresAt)}
                            </td>
                            <td className="px-4 py-2 text-right">
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                                  live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500',
                                )}
                              >
                                {live ? 'Còn hạn' : 'Hết hạn'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
