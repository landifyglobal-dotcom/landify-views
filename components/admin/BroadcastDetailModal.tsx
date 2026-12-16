'use client';

import { cancelBroadcastAction, getBroadcastAction, type BroadcastDetail } from '@/app/actions/admin-broadcast.actions';
import {
  canExpedite,
  confirmExpedite,
  fmtTime,
  STATUS_LABEL,
  STATUS_TONE,
  UrgentBadge,
  type ComposeInitial,
} from '@/components/admin/AdminBroadcastPanel';
import { describeAudience } from '@/components/admin/BroadcastAudiencePicker';
import { channelLabel } from '@/lib/broadcast-channels';
import { cn } from '@/lib/cn';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

const nf = new Intl.NumberFormat('vi-VN');

function fmtDuration(sec: number | null) {
  if (sec == null) return '—';
  if (sec < 60) return `${sec} giây`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} phút ${sec % 60} giây`;
  return `${Math.floor(m / 60)} giờ ${m % 60} phút`;
}

function Stat({
  label,
  value,
  sub,
  tone = 'slate',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'slate' | 'teal' | 'emerald' | 'rose';
}) {
  const color = { slate: 'text-slate-900', teal: 'text-teal-800', emerald: 'text-emerald-700', rose: 'text-rose-700' }[
    tone
  ];
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className={cn('mt-0.5 text-lg font-bold tabular-nums', color)}>{value}</p>
      {sub ? <p className="truncate text-[11px] text-slate-500">{sub}</p> : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="min-w-0 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

/**
 * Chi tiết 1 đợt thông báo hệ thống: nội dung, người nhận, kênh, tiến độ từng kênh, tỉ lệ đã xem (in-app),
 * mốc thời gian, lỗi gần nhất. Tự cập nhật khi đợt đang chờ / chạy.
 */
export function BroadcastDetailModal({
  id,
  onClose,
  onChanged,
  onRecreate,
  notify,
}: {
  id: number;
  onClose: () => void;
  /** Đợt bị huỷ → làm mới danh sách */
  onChanged: () => void;
  /** Mở modal soạn với nội dung của đợt này */
  onRecreate: (initial: ComposeInitial) => void;
  notify: (tone: 'success' | 'error', text: string) => void;
}) {
  const [item, setItem] = useState<BroadcastDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [expediting, setExpediting] = useState(false);

  const load = useCallback(async () => {
    const r = await getBroadcastAction(id);
    if (r.item) {
      setItem(r.item);
      setError(null);
    } else setError(r.error || 'Không tải được đợt gửi.');
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = item?.status === 'QUEUED' || item?.status === 'RUNNING';
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => {
      // Tab ẩn → không gọi API (tránh poll liên tục khi không ai xem)
      if (document.visibilityState === 'visible') void load();
    }, 4000);
    return () => window.clearInterval(t);
  }, [active, load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const cancel = async () => {
    if (!item || !window.confirm(`Huỷ đợt gửi "${item.title}"? Các lô đã gửi không thu hồi được.`)) return;
    setCancelling(true);
    const r = await cancelBroadcastAction(item.id);
    setCancelling(false);
    if (r.error) notify('error', r.error);
    else {
      notify('success', `Đã huỷ đợt gửi #${item.id}.`);
      onChanged();
      void load();
    }
  };

  const expedite = async () => {
    if (!item) return;
    setExpediting(true);
    const ok = await confirmExpedite(item, notify);
    setExpediting(false);
    if (ok) {
      onChanged();
      void load();
    }
  };

  const hasInApp = !!item?.channels.includes('in_app');
  const hasPush = !!item?.channels.includes('push');
  const hasEmail = !!item?.channels.includes('email');

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4">
      <button type="button" aria-label="Đóng" className="absolute inset-0 bg-slate-900/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bd-title"
        className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <div className="min-w-0 flex-1">
            <h2 id="bd-title" className="truncate text-base font-bold text-slate-900">
              Đợt gửi #{id}
              {item ? ` — ${item.title}` : ''}
            </h2>
            <p className="text-xs text-slate-500">
              {active ? 'Đang cập nhật tiến độ mỗi 4 giây' : 'Chi tiết & trạng thái thông báo hệ thống'}
            </p>
          </div>
          {item ? <UrgentBadge b={item} /> : null}
          {item ? (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[item.status]}`}>
              {STATUS_LABEL[item.status]}
            </span>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {!item ? (
            <p className={cn('py-12 text-center text-sm', error ? 'text-rose-700' : 'text-slate-500')}>
              {error || 'Đang tải…'}
            </p>
          ) : (
            <>
              {/* Tiến độ */}
              <section className="space-y-2">
                <div className="flex items-baseline justify-between text-xs text-slate-600">
                  <span>
                    {nf.format(item.processedCount)}/{nf.format(item.totalRecipients)} người · lô {item.batchesDone}/
                    {item.totalBatches}
                  </span>
                  <span className="font-semibold text-slate-900">{item.percent}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={cn(
                      'h-full transition-all',
                      item.status === 'FAILED'
                        ? 'bg-rose-500'
                        : item.status === 'CANCELLED'
                          ? 'bg-slate-400'
                          : 'bg-teal-600',
                    )}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </section>

              <section className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Stat
                  label="Người nhận"
                  value={nf.format(item.totalRecipients)}
                  sub={`${item.totalBatches} lô × ${nf.format(item.batchSize)}`}
                />
                <Stat
                  label="Trong ứng dụng"
                  value={hasInApp ? nf.format(item.inAppCreated) : '—'}
                  sub={hasInApp ? 'thông báo đã tạo' : 'Không gửi kênh này'}
                  tone="teal"
                />
                <Stat
                  label="Đã xem (trong ứng dụng)"
                  value={
                    hasInApp && item.readStats.inAppTotal > 0 ? `${Math.round(item.readStats.readRate * 100)}%` : '—'
                  }
                  sub={
                    hasInApp && item.readStats.inAppTotal > 0
                      ? `${nf.format(item.readStats.inAppRead)}/${nf.format(item.readStats.inAppTotal)} người`
                      : 'Không áp dụng'
                  }
                  tone="emerald"
                />
                <Stat
                  label="Thông báo đẩy"
                  value={hasPush ? nf.format(item.pushSent) : '—'}
                  sub={
                    hasPush
                      ? `lỗi ${nf.format(item.pushFailed)}${item.pushTokensCleared ? ` · dọn ${nf.format(item.pushTokensCleared)} token` : ''}`
                      : 'Không gửi kênh này'
                  }
                  tone={hasPush && item.pushFailed > item.pushSent ? 'rose' : 'slate'}
                />
                <Stat
                  label="Email"
                  value={hasEmail ? nf.format(item.emailSent) : '—'}
                  sub={
                    hasEmail
                      ? `lỗi ${nf.format(item.emailFailed)} · bỏ qua ${nf.format(item.emailSkipped)}`
                      : 'Không gửi kênh này'
                  }
                  tone={hasEmail && item.emailFailed > item.emailSent ? 'rose' : 'slate'}
                />
              </section>

              {item.lastError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  <b>Lỗi gần nhất</b>
                  {active ? ' (hệ thống tự thử lại)' : ''}: {item.lastError}
                </div>
              ) : null}

              {/* Nội dung & cấu hình */}
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Nội dung</h3>
                <dl className="space-y-2">
                  <Field label="Tiêu đề">
                    <span className="font-semibold">{item.title}</span>
                  </Field>
                  <Field label="Nội dung">
                    <span className="whitespace-pre-line">{item.body}</span>
                  </Field>
                  <Field label="Liên kết">
                    <span className="font-mono text-xs">{item.deeplink || '/dashboard/notifications (mặc định)'}</span>
                  </Field>
                  <Field label="Kênh gửi">
                    {item.channels.map((c) => channelLabel(c, true)).join(' · ')}
                  </Field>
                  <Field label="Người nhận">{describeAudience(item.audience)}</Field>
                  <Field label="Mức ưu tiên">
                    {item.priority === 'urgent' ? (
                      <span className="font-semibold text-rose-700">
                        ⚡ Gửi ngay
                        {item.expeditedAt ? (
                          <span className="font-normal text-slate-500"> · từ {fmtTime(item.expeditedAt)}</span>
                        ) : null}
                      </span>
                    ) : (
                      'Bình thường — gửi theo lô, nghỉ giữa các lô'
                    )}
                  </Field>
                </dl>
              </section>

              {/* Thời gian */}
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Thời gian</h3>
                <dl className="space-y-2">
                  <Field label="Tạo lúc">
                    {fmtTime(item.createdAt)}
                    {item.createdBy ? <span className="text-slate-500"> · bởi admin #{item.createdBy}</span> : null}
                  </Field>
                  <Field label="Bắt đầu gửi">{fmtTime(item.startedAt)}</Field>
                  <Field label="Kết thúc">{fmtTime(item.finishedAt)}</Field>
                  <Field label="Thời lượng">{fmtDuration(item.durationSeconds)}</Field>
                  {active ? <Field label="Lô kế tiếp">{fmtTime(item.nextRunAt)}</Field> : null}
                </dl>
              </section>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
          {item && active ? (
            <button
              type="button"
              disabled={cancelling}
              onClick={() => void cancel()}
              className="mr-auto rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              {cancelling ? 'Đang huỷ…' : 'Huỷ đợt gửi'}
            </button>
          ) : null}
          {item && canExpedite(item) ? (
            <button
              type="button"
              disabled={expediting}
              onClick={() => void expedite()}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {expediting ? 'Đang chuyển…' : '⚡ Gửi ngay'}
            </button>
          ) : null}
          {item ? (
            <button
              type="button"
              onClick={() =>
                onRecreate({
                  title: item.title,
                  body: item.body,
                  deeplink: item.deeplink,
                  channels: item.channels,
                  audience: item.audience ?? { mode: 'all' },
                })
              }
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ↻ Tạo lại từ thông báo này
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
