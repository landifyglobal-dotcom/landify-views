import { NotificationBanner } from '@/components/ui/NotificationToast';
import {
  formatDate,
  formatVnd,
  SEPAY_MATCH_LABELS,
  type Pagination,
  type SepayTransaction,
} from '@/lib/billing';
import { cn } from '@/lib/cn';
import Link from 'next/link';

const TABS = [
  { id: 'UNMATCHED', label: 'Cần đối chiếu' },
  { id: 'MATCHED', label: 'Đã tự xác nhận' },
  { id: '', label: 'Tất cả' },
] as const;

function href(status: string, page = 1) {
  const qs = new URLSearchParams({ status });
  if (page > 1) qs.set('page', String(page));
  return `/admin/sepay-transactions?${qs.toString()}`;
}

function statusStyle(s: string) {
  if (s === 'MATCHED') return 'bg-emerald-50 text-emerald-700';
  if (s === 'OUTGOING') return 'bg-slate-100 text-slate-500';
  return 'bg-amber-50 text-amber-800';
}

export function AdminSepayTransactionsPanel({
  items,
  pagination,
  status,
  forbidden,
  loadError,
}: {
  items: SepayTransaction[];
  pagination: Pagination;
  status: string;
  forbidden: boolean;
  loadError: string | null;
}) {
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Giao dịch SePay</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Tiền vào báo qua webhook SePay. Đúng mã đơn & đủ tiền thì tự cộng LAND; còn lại cần đối chiếu và xử lý ở{' '}
            <Link href="/admin/topup-orders" className="font-semibold text-teal-700 hover:underline">
              Đơn nạp LAND
            </Link>
            .
          </p>
        </div>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được xem giao dịch SePay." />
      ) : (
        <NotificationBanner tone="error" message={loadError} />
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.id || 'all'}
            href={href(t.id)}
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
              <th className="px-4 py-2.5">Nhận lúc</th>
              <th className="px-4 py-2.5">Ngân hàng</th>
              <th className="px-4 py-2.5 text-right">Số tiền</th>
              <th className="px-4 py-2.5">Nội dung</th>
              <th className="px-4 py-2.5">Mã đơn</th>
              <th className="px-4 py-2.5">Kết quả</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Không có giao dịch.
                </td>
              </tr>
            ) : (
              items.map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                    {formatDate(t.receivedAt, true)}
                    <span className="block text-slate-400">SePay #{t.id}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <span className="font-semibold text-slate-800">{t.gateway ?? '—'}</span>
                    <span className="block font-mono text-slate-500">{t.accountNumber ?? ''}</span>
                    {t.referenceCode ? <span className="block text-slate-400">{t.referenceCode}</span> : null}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums',
                      t.transferType === 'out' ? 'text-rose-700' : 'text-emerald-700',
                    )}
                  >
                    {t.transferType === 'out' ? '-' : '+'}
                    {formatVnd(t.transferAmount)}
                  </td>
                  <td className="max-w-[260px] px-4 py-2.5 text-xs text-slate-700">
                    <span className="line-clamp-2 break-words font-mono">{t.content ?? '—'}</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">
                    {t.orderCode ? (
                      <Link
                        href={`/admin/topup-orders?status=&q=${encodeURIComponent(t.orderCode)}`}
                        className="font-semibold text-teal-700 hover:underline"
                      >
                        {t.orderCode}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', statusStyle(t.matchStatus))}>
                      {SEPAY_MATCH_LABELS[t.matchStatus] ?? t.matchStatus}
                    </span>
                    {t.note ? <span className="mt-1 block max-w-[220px] text-xs text-slate-500">{t.note}</span> : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {pagination.totalPages > 1 ? (
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-2 text-sm">
            <Link
              href={href(status, Math.max(1, pagination.page - 1))}
              className={cn('text-teal-700 hover:underline', pagination.page <= 1 && 'pointer-events-none opacity-40')}
            >
              ← Trước
            </Link>
            <span className="text-slate-500">
              {pagination.page}/{pagination.totalPages} · {pagination.total} giao dịch
            </span>
            <Link
              href={href(status, Math.min(pagination.totalPages, pagination.page + 1))}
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
