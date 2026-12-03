'use client';

import {
  cancelBroadcastAction,
  createBroadcastAction,
  expediteBroadcastAction,
  getBroadcastEstimateAction,
  listBroadcastsAction,
  type Broadcast,
  type BroadcastAudience,
  type BroadcastEstimate,
} from '@/app/actions/admin-broadcast.actions';
import { BroadcastAudiencePicker, describeAudience } from '@/components/admin/BroadcastAudiencePicker';
import { ToastNotification } from '@/components/ui/NotificationToast';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

export const STATUS_LABEL: Record<Broadcast['status'], string> = {
  QUEUED: 'Chờ chạy',
  RUNNING: 'Đang gửi',
  DONE: 'Hoàn tất',
  CANCELLED: 'Đã huỷ',
  FAILED: 'Lỗi',
};
export const STATUS_TONE: Record<Broadcast['status'], string> = {
  QUEUED: 'bg-amber-100 text-amber-800',
  RUNNING: 'bg-sky-100 text-sky-800',
  DONE: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-slate-100 text-slate-600',
  FAILED: 'bg-rose-100 text-rose-800',
};
const nf = new Intl.NumberFormat('vi-VN');
export const fmtTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

const TITLE_MAX = 120;
const BODY_MAX = 1000;
const inputClass =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

/** Liên kết hay dùng — bấm để điền nhanh */
const LINK_SUGGESTIONS = [
  { href: '/dashboard/billing', label: 'Nạp LAND' },
  { href: '/tin-dang-tro', label: 'Tin đăng' },
  { href: '/tin-tuc', label: 'Tin tức' },
  { href: '/dashboard/notifications', label: 'Thông báo' },
];

export type Toast = { tone: 'success' | 'error'; text: string; key: number };
export type Channel = 'in_app' | 'push';

// ---------- Modal soạn thông báo ----------

/** Dữ liệu điền sẵn khi "Tạo lại từ thông báo này" */
export type ComposeInitial = {
  title?: string;
  body?: string;
  deeplink?: string | null;
  channels?: Channel[];
  audience?: BroadcastAudience | null;
};

export function ComposeModal({
  onClose,
  onCreated,
  notify,
  initial,
}: {
  onClose: () => void;
  onCreated: (item: Broadcast) => void;
  notify: (tone: Toast['tone'], text: string) => void;
  initial?: ComposeInitial;
}) {
  const [estimate, setEstimate] = useState<BroadcastEstimate | null>(null);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [deeplink, setDeeplink] = useState(initial?.deeplink ?? '');
  const [channels, setChannels] = useState<Channel[]>(
    initial?.channels?.length ? initial.channels : ['in_app', 'push'],
  );
  const [audience, setAudience] = useState<BroadcastAudience>(initial?.audience ?? { mode: 'all' });
  const [provinceNames, setProvinceNames] = useState<Record<string, string>>({});
  const [wardNames, setWardNames] = useState<Record<string, string>>({});
  const [estimating, setEstimating] = useState(false);
  const [step, setStep] = useState<'compose' | 'confirm'>('compose');
  const [acknowledged, setAcknowledged] = useState(false);
  const [sending, setSending] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);

  // Ước tính số người nhận theo đúng điều kiện đang chọn (debounce khi đổi bộ lọc)
  const audienceKey = JSON.stringify(audience);
  useEffect(() => {
    if (audience.mode === 'specific' && audience.accountIds.length === 0) {
      setEstimate((prev) => (prev ? { ...prev, totalRecipients: 0, totalBatches: 0 } : prev));
      setEstimateError(null);
      return;
    }
    let alive = true;
    setEstimating(true);
    const t = window.setTimeout(() => {
      void getBroadcastEstimateAction(audience).then((r) => {
        if (!alive) return;
        setEstimating(false);
        if (r.error || !r.data) {
          setEstimateError(r.error || 'Không ước tính được số người nhận.');
          return;
        }
        setEstimateError(null);
        setEstimate(r.data);
        // Máy chủ chưa cấu hình Firebase → bỏ kênh đẩy
        if (!r.data.pushEnabled) setChannels((prev) => prev.filter((c) => c !== 'push'));
      });
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- audienceKey đại diện cho audience
  }, [audienceKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, sending]);

  const toggleChannel = (c: Channel) =>
    setChannels((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  /** Báo lỗi nhập liệu: toast + viền đỏ + đưa con trỏ tới ô lỗi */
  const fieldError = (id: string, text: string) => {
    notify('error', text);
    setInvalid(id);
    window.setTimeout(() => document.getElementById(id)?.focus(), 0);
  };

  const goConfirm = () => {
    setInvalid(null);
    if (title.trim().length < 3) return fieldError('bc-title', 'Tiêu đề cần ít nhất 3 ký tự.');
    if (body.trim().length < 3) return fieldError('bc-body', 'Nội dung cần ít nhất 3 ký tự.');
    if (deeplink.trim() && !/^\/(?!\/)\S*$/.test(deeplink.trim())) {
      return fieldError('bc-link', 'Liên kết phải là đường dẫn trong website, bắt đầu bằng / (vd. /tin-tuc).');
    }
    if (!channels.length) return notify('error', 'Chọn ít nhất 1 kênh gửi.');
    if (audience.mode === 'specific' && audience.accountIds.length === 0) {
      return notify('error', 'Chưa chọn người nhận nào — tìm và chọn tài khoản, hoặc dán danh sách ID.');
    }
    if (estimating) return notify('error', 'Đang ước tính số người nhận, vui lòng thử lại sau giây lát.');
    if (estimate && estimate.totalRecipients === 0) {
      return notify('error', 'Không có người dùng nào khớp điều kiện người nhận.');
    }
    setAcknowledged(false);
    setStep('confirm');
  };

  const [sendingUrgent, setSendingUrgent] = useState(false);
  const send = async (urgent: boolean) => {
    if (
      urgent &&
      !window.confirm(
        '“Gửi ngay” dành cho thông báo QUAN TRỌNG: đợt này được xử lý trước mọi đợt khác và gửi liên tục (nghỉ rất ngắn giữa các lô). Tiếp tục?',
      )
    ) {
      return;
    }
    setSending(true);
    setSendingUrgent(urgent);
    const r = await createBroadcastAction({ title, body, deeplink, channels, audience, urgent });
    setSending(false);
    if (r.error || !r.item) {
      notify('error', r.error || 'Không tạo được đợt gửi.');
      return;
    }
    onCreated(r.item);
  };

  const total = estimate ? nf.format(estimate.totalRecipients) : '…';
  const pushDisabled = estimate?.pushEnabled === false;
  const errClass = (id: string) => (invalid === id ? 'border-rose-400 ring-2 ring-rose-100' : '');

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4">
      <button
        type="button"
        aria-label="Đóng"
        className="absolute inset-0 bg-slate-900/60"
        onClick={() => !sending && onClose()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bc-modal-title"
        className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
      >
        {/* Đầu modal */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-lg">📣</span>
          <div className="min-w-0 flex-1">
            <h2 id="bc-modal-title" className="text-base font-bold text-slate-900">
              {step === 'compose' ? 'Tạo thông báo hệ thống' : 'Xác nhận gửi thông báo'}
            </h2>
            <p className="text-xs text-slate-500">
              {step === 'compose' ? 'Bước 1/2 · Soạn nội dung' : 'Bước 2/2 · Kiểm tra lại trước khi gửi'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            aria-label="Đóng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* Người nhận */}
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-700">
          {estimate ? (
            <>
              Người nhận: <b className="text-slate-900">{estimating ? '…' : total}</b> tài khoản đang hoạt động ·{' '}
              {describeAudience(audience, provinceNames, wardNames)} · gửi nền <b>{estimate.totalBatches}</b> lô ×{' '}
              {nf.format(estimate.batchSize)} người
              {pushDisabled ? (
                <span className="ml-1 font-semibold text-rose-700">
                  · Thông báo đẩy chưa cấu hình trên máy chủ (thiếu khoá Firebase)
                </span>
              ) : null}
            </>
          ) : estimateError ? (
            <span className="text-rose-700">{estimateError}</span>
          ) : (
            'Đang ước tính số người nhận…'
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {step === 'compose' ? (
            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_300px]">
              {/* Soạn */}
              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                    Tiêu đề{' '}
                    <span className="font-normal tabular-nums text-slate-400">
                      {title.length}/{TITLE_MAX}
                    </span>
                  </span>
                  <input
                    id="bc-title"
                    value={title}
                    maxLength={TITLE_MAX}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (invalid === 'bc-title') setInvalid(null);
                    }}
                    placeholder="VD: Khuyến mãi nạp LAND tháng 12 — tặng thêm 20%"
                    className={cn(inputClass, errClass('bc-title'))}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                    Nội dung{' '}
                    <span className="font-normal tabular-nums text-slate-400">
                      {body.length}/{BODY_MAX}
                    </span>
                  </span>
                  <textarea
                    id="bc-body"
                    value={body}
                    maxLength={BODY_MAX}
                    rows={5}
                    onChange={(e) => {
                      setBody(e.target.value);
                      if (invalid === 'bc-body') setInvalid(null);
                    }}
                    placeholder="Nội dung ngắn gọn, rõ hành động người dùng cần làm…"
                    className={cn(
                      'w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100',
                      errClass('bc-body'),
                    )}
                  />
                  <span className="text-[11px] text-slate-500">Thông báo đẩy thường chỉ hiện ~2 dòng đầu.</span>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Liên kết khi bấm (không bắt buộc)
                  </span>
                  <input
                    id="bc-link"
                    value={deeplink}
                    maxLength={300}
                    placeholder="/tin-tuc/khuyen-mai"
                    onChange={(e) => {
                      setDeeplink(e.target.value);
                      if (invalid === 'bc-link') setInvalid(null);
                    }}
                    className={cn(inputClass, 'font-mono', errClass('bc-link'))}
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {LINK_SUGGESTIONS.map((s) => (
                    <button
                      key={s.href}
                      type="button"
                      onClick={() => setDeeplink(s.href)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                        deeplink === s.href
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 text-slate-600 hover:border-teal-300',
                      )}
                    >
                      {s.label} <span className="font-mono font-normal text-slate-400">{s.href}</span>
                    </button>
                  ))}
                </div>

                <BroadcastAudiencePicker
                  value={audience}
                  onChange={setAudience}
                  onProvinceNames={setProvinceNames}
                  onWardNames={setWardNames}
                />

                <fieldset>
                  <legend className="mb-1 text-xs font-semibold text-slate-700">Kênh gửi</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        { id: 'in_app', icon: '🔔', label: 'Trong ứng dụng', hint: 'Chuông thông báo khi đăng nhập' },
                        { id: 'push', icon: '📲', label: 'Thông báo đẩy', hint: 'Trình duyệt / điện thoại đã bật' },
                      ] as const
                    ).map((c) => {
                      const disabled = c.id === 'push' && pushDisabled;
                      const on = channels.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={cn(
                            'flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm',
                            on ? 'border-teal-600 bg-teal-50/60' : 'border-slate-200',
                            disabled && 'cursor-not-allowed opacity-50',
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={disabled}
                            onChange={() => toggleChannel(c.id)}
                            className="mt-0.5 accent-teal-700"
                          />
                          <span>
                            <span className="font-semibold text-slate-800">
                              {c.icon} {c.label}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {disabled ? 'Chưa cấu hình trên máy chủ' : c.hint}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">Không gửi email hàng loạt.</p>
                </fieldset>
              </div>

              {/* Xem trước */}
              <aside className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Xem trước</p>
                <div className="rounded-xl border border-slate-200 bg-slate-100 p-3">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Thông báo đẩy
                  </p>
                  <div className="flex gap-2.5 rounded-lg bg-white p-2.5 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/favicon.ico" alt="" className="h-8 w-8 shrink-0 rounded" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {title.trim() || 'Tiêu đề thông báo'}
                      </p>
                      <p className="line-clamp-2 text-[11px] text-slate-600">{body.trim() || 'Nội dung thông báo…'}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">LANDIFI · vừa xong</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Chuông trong ứng dụng
                  </p>
                  <div className="flex gap-2 rounded-lg bg-teal-50/60 p-2.5">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">{title.trim() || 'Tiêu đề thông báo'}</p>
                      <p className="line-clamp-3 whitespace-pre-line text-[11px] text-slate-600">
                        {body.trim() || 'Nội dung thông báo…'}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-teal-700">
                        → {deeplink.trim() || '/dashboard/notifications'}
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            /* Xác nhận */
            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Thông báo sẽ gửi tới <b>{total}</b> người dùng (
                {describeAudience(audience, provinceNames, wardNames).toLowerCase()}) và <b>không thể thu hồi</b> sau
                khi đã gửi. Có thể huỷ các lô chưa chạy trong danh sách đợt gửi.
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
                <dt className="text-xs text-slate-500">Tiêu đề</dt>
                <dd className="font-semibold text-slate-900">{title.trim()}</dd>
                <dt className="text-xs text-slate-500">Nội dung</dt>
                <dd className="whitespace-pre-line text-slate-800">{body.trim()}</dd>
                <dt className="text-xs text-slate-500">Liên kết</dt>
                <dd className="font-mono text-slate-700">{deeplink.trim() || '/dashboard/notifications (mặc định)'}</dd>
                <dt className="text-xs text-slate-500">Kênh gửi</dt>
                <dd className="text-slate-800">
                  {channels.map((c) => (c === 'in_app' ? 'Trong ứng dụng' : 'Thông báo đẩy')).join(' · ')}
                </dd>
                <dt className="text-xs text-slate-500">Người nhận</dt>
                <dd className="text-slate-800">
                  {total} tài khoản đang hoạt động · {describeAudience(audience, provinceNames, wardNames)}
                  {estimate ? ` · ${estimate.totalBatches} lô × ${nf.format(estimate.batchSize)}` : ''}
                </dd>
              </dl>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 accent-teal-700"
                />
                Tôi đã kiểm tra nội dung, liên kết, người nhận và đồng ý gửi.
              </label>
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <b className="text-rose-700">⚡ Gửi ngay</b> — dành cho thông báo quan trọng (bảo trì, sự cố, thay đổi
                chính sách…): được xử lý trước mọi đợt đang chờ, chỉ nghỉ rất ngắn giữa các lô và thông báo đẩy được ưu
                tiên cao.
              </p>
            </div>
          )}
        </div>

        {/* Chân modal */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
          {step === 'compose' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={goConfirm}
                className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Tiếp tục →
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('compose')}
                disabled={sending}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                ← Sửa lại
              </button>
              <button
                type="button"
                onClick={() => void send(false)}
                disabled={!acknowledged || sending}
                title="Gửi nền theo lô, nghỉ giữa các lô — không ảnh hưởng hệ thống"
                className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                {sending && !sendingUrgent ? 'Đang tạo đợt gửi…' : `Gửi tới ${total} người`}
              </button>
              <button
                type="button"
                onClick={() => void send(true)}
                disabled={!acknowledged || sending}
                title="Thông báo quan trọng: ưu tiên trước mọi đợt khác, gửi liên tục, thông báo đẩy ưu tiên cao"
                className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {sending && sendingUrgent ? 'Đang gửi ngay…' : '⚡ Gửi ngay'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Đợt đang chờ / đang gửi và chưa ưu tiên → cho phép "Gửi ngay" */
export function canExpedite(b: Pick<Broadcast, 'status' | 'priority'>) {
  return (b.status === 'QUEUED' || b.status === 'RUNNING') && b.priority !== 'urgent';
}

export function UrgentBadge({ b }: { b: Pick<Broadcast, 'priority' | 'expeditedAt'> }) {
  if (b.priority !== 'urgent') return null;
  return (
    <span
      className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
      title={b.expeditedAt ? `Gửi ngay từ ${fmtTime(b.expeditedAt)}` : 'Gửi ngay'}
    >
      ⚡ Ưu tiên
    </span>
  );
}

/** Hỏi xác nhận rồi chuyển đợt sang "Gửi ngay"; trả về true nếu thành công */
export async function confirmExpedite(
  b: Pick<Broadcast, 'id' | 'title'>,
  notify: (tone: 'success' | 'error', text: string) => void,
) {
  if (
    !window.confirm(
      `Chuyển đợt "${b.title}" sang GỬI NGAY? Đợt này sẽ được xử lý trước các đợt khác và gửi liên tục các lô còn lại.`,
    )
  ) {
    return false;
  }
  const r = await expediteBroadcastAction(b.id);
  if (r.error) {
    notify('error', r.error);
    return false;
  }
  notify('success', `Đợt #${b.id} đã chuyển sang Gửi ngay.`);
  return true;
}

// ---------- Khung chính: danh sách đợt gửi + nút tạo ----------

/**
 * Gửi thông báo tới toàn bộ người dùng đang hoạt động.
 * Backend chạy nền theo lô (mặc định 10.000 người / lô, nghỉ giữa các lô) — trang này tạo đợt (qua modal) và theo dõi.
 */
export function AdminBroadcastPanel() {
  const [items, setItems] = useState<Broadcast[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [composing, setComposing] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const notify = useCallback((tone: Toast['tone'], text: string) => setToast({ tone, text, key: Date.now() }), []);

  const refresh = useCallback(async () => {
    const r = await listBroadcastsAction({ limit: 5 });
    if (r.error) notify('error', r.error);
    else setItems(r.items);
    setLoaded(true);
  }, [notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Có đợt đang chờ / chạy → tự cập nhật tiến độ mỗi 4 giây
  const active = items.some((b) => b.status === 'QUEUED' || b.status === 'RUNNING');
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

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <ToastNotification
        message={toast?.text}
        tone={toast?.tone ?? 'success'}
        title={toast?.tone === 'error' ? 'Thông báo hệ thống' : 'Đã tạo đợt gửi'}
        showKey={toast?.key}
        durationMs={toast?.tone === 'error' ? 5000 : 4000}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Gửi thông báo hệ thống</h2>
          <p className="text-xs text-slate-500">
            Tới mọi người dùng, theo nhóm hoặc danh sách chọn tay — gửi nền theo lô 10.000 người, không làm chậm hệ
            thống.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/notifications/broadcasts" className="text-sm font-semibold text-teal-700 hover:underline">
            Quản lý tất cả →
          </Link>
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            + Tạo thông báo
          </button>
        </div>
      </div>

      <div className="border-t border-slate-100 px-4 py-3 sm:px-5">
        {!loaded ? (
          <p className="py-4 text-center text-sm text-slate-500">Đang tải các đợt gửi…</p>
        ) : items.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            Chưa có đợt gửi nào. Bấm “+ Tạo thông báo” để bắt đầu.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((b) => (
              <li key={b.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    #{b.id} {b.title}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[b.status]}`}>
                    {STATUS_LABEL[b.status]}
                  </span>
                  <UrgentBadge b={b} />
                  <span className="text-xs text-slate-500">{fmtTime(b.createdAt)}</span>
                  {b.status === 'QUEUED' || b.status === 'RUNNING' ? (
                    <span className="ml-auto flex items-center gap-3">
                      {canExpedite(b) ? (
                        <button
                          type="button"
                          onClick={() =>
                            void confirmExpedite(b, notify).then((ok) => {
                              if (ok) void refresh();
                            })
                          }
                          className="text-xs font-semibold text-amber-700 hover:underline"
                        >
                          ⚡ Gửi ngay
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void cancel(b)}
                        className="text-xs font-semibold text-rose-700 hover:underline"
                      >
                        Huỷ
                      </button>
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-500">Người nhận: {describeAudience(b.audience)}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-teal-600 transition-all" style={{ width: `${b.percent}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {nf.format(b.processedCount)}/{nf.format(b.totalRecipients)} người ({b.percent}%) · lô {b.batchesDone}
                  /{b.totalBatches}
                  {b.channels.includes('in_app') ? ` · trong ứng dụng ${nf.format(b.inAppCreated)}` : ''}
                  {b.channels.includes('push')
                    ? ` · đẩy thành công ${nf.format(b.pushSent)}, lỗi ${nf.format(b.pushFailed)}${b.pushTokensCleared ? `, đã dọn ${nf.format(b.pushTokensCleared)} token hỏng` : ''}`
                    : ''}
                </p>
                {b.lastError ? (
                  <p className="mt-1 text-xs text-rose-700">Lỗi gần nhất (tự thử lại): {b.lastError}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {composing ? (
        <ComposeModal
          onClose={() => setComposing(false)}
          notify={notify}
          onCreated={(item) => {
            setComposing(false);
            notify(
              'success',
              item.priority === 'urgent'
                ? `⚡ Đang gửi ngay tới ${nf.format(item.totalRecipients)} người (${item.totalBatches} lô) — ưu tiên trước các đợt khác.`
                : `Đã xếp hàng gửi tới ${nf.format(item.totalRecipients)} người (${item.totalBatches} lô × ${nf.format(item.batchSize)}). Theo dõi tiến độ trong danh sách.`,
            );
            void refresh();
          }}
        />
      ) : null}
    </section>
  );
}
