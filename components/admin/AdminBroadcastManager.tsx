'use client';

import {
  cancelBroadcastAction,
  listBroadcastsAction,
  type Broadcast,
  type BroadcastListResult,
} from '@/app/actions/admin-broadcast.actions';
import {
  canExpedite,
  ComposeModal,
  confirmExpedite,
  fmtTime,
  STATUS_LABEL,
  STATUS_TONE,
  type ComposeInitial,
  type Toast,
  UrgentBadge,
} from '@/components/admin/AdminBroadcastPanel';
import { BroadcastDetailModal } from '@/components/admin/BroadcastDetailModal';
import { describeAudience } from '@/components/admin/BroadcastAudiencePicker';
import { ToastNotification } from '@/components/ui/NotificationToast';
import { cn } from '@/lib/cn';
import { useCallback, useEffect, useState } from 'react';

const nf = new Intl.NumberFormat('vi-VN');
const PAGE_SIZE = 10;

const TABS: Array<{ id: '' | Broadcast['status']; label: string }> = [
  { id: '', label: 'Tất cả' },
  { id: 'RUNNING', label: 'Đang gửi' },
  { id: 'QUEUED', label: 'Chờ chạy' },
  { id: 'DONE', label: 'Hoàn tất' },
  { id: 'CANCELLED', label: 'Đã huỷ' },
  { id: 'FAILED', label: 'Lỗi' },
];

/**
 * Quản lý thông báo hệ thống: danh sách đợt gửi (lọc trạng thái, tìm kiếm, phân trang),
 * xem chi tiết / trạng thái từng đợt, huỷ, tạo mới hoặc tạo lại từ đợt cũ.
 */
export function AdminBroadcastManager() {
  const [status, setStatus] = useState<'' | Broadcast['status']>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BroadcastListResult | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [compose, setCompose] = useState<{ initial?: ComposeInitial } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const notify = useCallback((tone: Toast['tone'], text: string) => setToast({ tone, text, key: Date.now() }), []);

  const refresh = useCallback(async () => {
    const r = await listBroadcastsAction({ status: status || undefined, q: query, page, limit: PAGE_SIZE });
    if (r.error) notify('error', r.error);
    setData(r);
  }, [status, query, page, notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Có đợt đang chờ / chạy trên trang → tự cập nhật tiến độ
  const active = !!data?.items.some((b) => b.status === 'QUEUED' || b.status === 'RUNNING');
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => {
      // Tab ẩn → không gọi API (tránh poll liên tục khi không ai xem)
      if (document.visibilityState === 'visible') void refresh();
    }, 4000);
    return () => window.clearInterval(t);
  }, [active, refresh]);

  const cancel = async (b: Broadcast) => {
    if (!window.confirm(`Huỷ đợt gửi "${b.title}"? Các lô đã gửi không thu hồi được.`)) return;
    const r = await cancelBroadcastAction(b.id);
    if (r.error) notify('error', r.error);
    else notify('success', `Đã huỷ đợt gửi #${b.id}.`);
    void refresh();
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-4">
      <ToastNotification
        message={toast?.text}
        tone={toast?.tone ?? 'success'}
        title="Thông báo hệ thống"
        key={toast?.key}
        durationMs={toast?.tone === 'error' ? 5000 : 4000}
      />

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Thông báo hệ thống</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý các đợt gửi tới người dùng — xem chi tiết, trạng thái, tiến độ từng kênh và tỉ lệ đã xem.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCompose({})}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          + Tạo thông báo
        </button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1">
          {TABS.map((t) => {
            const count = data?.counts[t.id || 'ALL'] ?? 0;
            return (
              <button
                key={t.id || 'all'}
                type="button"
                onClick={() => {
                  setStatus(t.id);
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-semibold',
                  status === t.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50',
                )}
              >
                {t.label}
                <span
                  className={cn('ml-1.5 text-xs tabular-nums', status === t.id ? 'text-teal-100' : 'text-slate-400')}
                >
                  {nf.format(count)}
                </span>
              </button>
            );
          })}
        </nav>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
            setPage(1);
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tiêu đề / nội dung"
            className="h-9 w-64 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none"
          />
          <button type="submit" className="rounded-lg bg-slate-800 px-3 text-sm font-semibold text-white">
            Tìm
          </button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2.5">#</th>
              <th className="px-3 py-2.5">Thông báo</th>
              <th className="px-3 py-2.5">Người nhận</th>
              <th className="px-3 py-2.5">Kênh</th>
              <th className="px-3 py-2.5">Trạng thái</th>
              <th className="px-3 py-2.5">Tiến độ</th>
              <th className="px-3 py-2.5">Tạo lúc</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!data ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-slate-500">
                  Đang tải…
                </td>
              </tr>
            ) : data.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-slate-500">
                  {query || status
                    ? 'Không có đợt gửi phù hợp.'
                    : 'Chưa có đợt gửi nào. Bấm “+ Tạo thông báo” để bắt đầu.'}
                </td>
              </tr>
            ) : (
              data.items.map((b) => (
                <tr key={b.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 tabular-nums text-slate-500">{b.id}</td>
                  <td className="max-w-[280px] px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailId(b.id)}
                      className="block max-w-full truncate text-left font-semibold text-slate-900 hover:text-teal-700 hover:underline"
                    >
                      {b.title}
                    </button>
                    <p className="line-clamp-1 text-xs text-slate-500">{b.body}</p>
                  </td>
                  <td className="max-w-[220px] px-3 py-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">{nf.format(b.totalRecipients)}</span> người
                    <span className="block truncate" title={describeAudience(b.audience)}>
                      {describeAudience(b.audience)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-base" title={b.channels.join(', ')}>
                    {b.channels.includes('in_app') ? <span title="Trong ứng dụng">🔔</span> : null}
                    {b.channels.includes('push') ? <span title="Thông báo đẩy (FCM)">📲</span> : null}
                    {b.channels.includes('email') ? <span title="Email">✉️</span> : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[b.status]}`}>
                      {STATUS_LABEL[b.status]}
                    </span>
                    {b.priority === 'urgent' ? (
                      <span className="ml-1">
                        <UrgentBadge b={b} />
                      </span>
                    ) : null}
                    {b.lastError ? (
                      <p className="mt-1 max-w-[160px] truncate text-[11px] text-rose-700" title={b.lastError}>
                        {b.lastError}
                      </p>
                    ) : null}
                  </td>
                  <td className="w-40 px-3 py-2.5">
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-teal-600" style={{ width: `${b.percent}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] tabular-nums text-slate-500">
                      {b.percent}% · lô {b.batchesDone}/{b.totalBatches}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">{fmtTime(b.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setDetailId(b.id)}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      Chi tiết
                    </button>
                    {canExpedite(b) ? (
                      <button
                        type="button"
                        onClick={() =>
                          void confirmExpedite(b, notify).then((ok) => {
                            if (ok) void refresh();
                          })
                        }
                        className="ml-3 font-semibold text-amber-700 hover:underline"
                      >
                        ⚡ Gửi ngay
                      </button>
                    ) : null}
                    {b.status === 'QUEUED' || b.status === 'RUNNING' ? (
                      <button
                        type="button"
                        onClick={() => void cancel(b)}
                        className="ml-3 font-semibold text-rose-700 hover:underline"
                      >
                        Huỷ
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg px-3 py-1 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-40"
          >
            ← Trước
          </button>
          <span className="text-slate-500">
            Trang {page}/{pages} · {nf.format(data?.total ?? 0)} đợt
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg px-3 py-1 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-40"
          >
            Sau →
          </button>
        </div>
      ) : null}

      {detailId != null ? (
        <BroadcastDetailModal
          id={detailId}
          notify={notify}
          onClose={() => setDetailId(null)}
          onChanged={() => void refresh()}
          onRecreate={(initial) => {
            setDetailId(null);
            setCompose({ initial });
          }}
        />
      ) : null}

      {compose ? (
        <ComposeModal
          initial={compose.initial}
          notify={notify}
          onClose={() => setCompose(null)}
          onCreated={(item) => {
            setCompose(null);
            notify(
              'success',
              item.priority === 'urgent'
                ? `⚡ Đang gửi ngay tới ${nf.format(item.totalRecipients)} người (${item.totalBatches} lô) — ưu tiên trước các đợt khác.`
                : `Đã xếp hàng gửi tới ${nf.format(item.totalRecipients)} người (${item.totalBatches} lô). Theo dõi trong danh sách.`,
            );
            setStatus('');
            setPage(1);
            void refresh();
          }}
        />
      ) : null}
    </div>
  );
}
