'use client';

import {
  createBroadcastAction,
  expediteBroadcastAction,
  getBroadcastEstimateAction,
  type Broadcast,
  type BroadcastAudience,
  type BroadcastEstimate,
} from '@/app/actions/admin-broadcast.actions';
import { BroadcastAudiencePicker, describeAudience } from '@/components/admin/BroadcastAudiencePicker';
import { BROADCAST_CHANNEL_META, channelLabel, formatEta, type BroadcastChannelId } from '@/lib/broadcast-channels';
import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';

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
  { href: '/dashboard/billing', label: 'Thanh toán' },
  { href: '/tin-dang-tro', label: 'Tin đăng' },
  { href: '/tin-tuc', label: 'Tin tức' },
  { href: '/dashboard/notifications', label: 'Thông báo' },
];

export type Toast = { tone: 'success' | 'error'; text: string; key: number };
export type Channel = BroadcastChannelId;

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
        // Máy chủ chưa cấu hình SMTP → bỏ kênh email
        if (!r.data.emailEnabled) setChannels((prev) => prev.filter((c) => c !== 'email'));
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
    if (channels.includes('email') && estimate) {
      if (estimate.emailRecipients === 0) {
        return notify('error', 'Không có người nhận nào đủ điều kiện nhận email (cần email đã xác thực, chưa tắt nhận email).');
      }
      if (estimate.emailRecipients > estimate.emailMaxRecipients) {
        return notify(
          'error',
          `Mỗi đợt gửi email tối đa ${nf.format(estimate.emailMaxRecipients)} người, hiện khớp ${nf.format(estimate.emailRecipients)}. Thu hẹp người nhận hoặc bỏ kênh email.`,
        );
      }
    }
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
  const emailDisabled = estimate?.emailEnabled === false;
  const emailOn = channels.includes('email');
  const emailTooMany = !!estimate && emailOn && estimate.emailRecipients > estimate.emailMaxRecipients;
  const emailEta = estimate && emailOn ? formatEta(estimate.emailRecipients / Math.max(1, estimate.emailPerSecond)) : null;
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
              {describeAudience(audience, provinceNames)} · gửi nền <b>{estimate.totalBatches}</b> lô ×{' '}
              {nf.format(estimate.batchSize)} người
              {pushDisabled ? (
                <span className="ml-1 font-semibold text-rose-700">
                  · Thông báo đẩy chưa cấu hình trên máy chủ (thiếu khoá Firebase)
                </span>
              ) : null}
              {emailDisabled ? (
                <span className="ml-1 font-semibold text-rose-700">· Email chưa cấu hình trên máy chủ (thiếu SMTP)</span>
              ) : null}
              {estimate && emailOn && !emailDisabled ? (
                <span className={cn('ml-1 font-semibold', emailTooMany ? 'text-rose-700' : 'text-teal-800')}>
                  · Email: {estimating ? '…' : nf.format(estimate.emailRecipients)} người đủ điều kiện
                  {emailTooMany
                    ? ` (vượt trần ${nf.format(estimate.emailMaxRecipients)}/đợt)`
                    : emailEta
                      ? ` (≈ ${emailEta})`
                      : ''}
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
                    placeholder="VD: Bảo trì hệ thống tối nay"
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
                    placeholder="/tin-tuc"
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
                />

                <fieldset>
                  <legend className="mb-1 text-xs font-semibold text-slate-700">Kênh gửi</legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(
                      [
                        { id: 'in_app', hint: 'Chuông thông báo khi đăng nhập' },
                        { id: 'push', hint: 'Trình duyệt / điện thoại đã bật' },
                        { id: 'email', hint: 'Chỉ người có email đã xác thực và chưa tắt nhận email' },
                      ] as const
                    ).map((c) => {
                      const disabled = (c.id === 'push' && pushDisabled) || (c.id === 'email' && emailDisabled);
                      const on = channels.includes(c.id);
                      const meta = BROADCAST_CHANNEL_META[c.id];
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
                              {meta.icon} {meta.label}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {disabled ? 'Chưa cấu hình trên máy chủ' : c.hint}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {emailOn && estimate && !emailDisabled ? (
                    <p
                      className={cn(
                        'mt-1.5 rounded-lg px-3 py-2 text-[11px]',
                        emailTooMany ? 'bg-rose-50 text-rose-800' : 'bg-slate-50 text-slate-600',
                      )}
                    >
                      Email gửi chậm có kiểm soát (≈ {estimate.emailPerSecond} thư/giây, mỗi lô{' '}
                      {nf.format(estimate.emailBatchSize)} người) để không bị nhà cung cấp chặn; tối đa{' '}
                      {nf.format(estimate.emailMaxRecipients)} người nhận mỗi đợt. Người chưa xác thực email hoặc đã tắt
                      nhận email sẽ được bỏ qua (vẫn nhận thông báo trong ứng dụng).
                    </p>
                  ) : null}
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
                    <img src="/assets/png/icon-tile-192.png" alt="" className="h-8 w-8 shrink-0 rounded" />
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
                {emailOn ? (
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Email</p>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {(title.trim() || 'Tiêu đề thông báo') + ' — LANDIFY'}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">Xin chào bạn,</p>
                      <p className="line-clamp-3 whitespace-pre-line text-[11px] text-slate-600">
                        {body.trim() || 'Nội dung thông báo…'}
                      </p>
                      <span className="mt-1.5 inline-block rounded bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white">
                        Xem chi tiết
                      </span>
                    </div>
                  </div>
                ) : null}
              </aside>
            </div>
          ) : (
            /* Xác nhận */
            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Thông báo sẽ gửi tới <b>{total}</b> người dùng (
                {describeAudience(audience, provinceNames).toLowerCase()}) và <b>không thể thu hồi</b> sau
                khi đã gửi. Có thể huỷ các lô chưa chạy trong danh sách đợt gửi.
                {emailOn && estimate ? (
                  <span className="mt-1 block">
                    ✉️ Email gửi tới <b>{nf.format(estimate.emailRecipients)}</b> người đủ điều kiện, mất khoảng{' '}
                    <b>{emailEta}</b>; người chưa xác thực email hoặc đã tắt nhận email sẽ bị bỏ qua.
                  </span>
                ) : null}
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
                  {channels.map((c) => channelLabel(c)).join(' · ')}
                </dd>
                <dt className="text-xs text-slate-500">Người nhận</dt>
                <dd className="text-slate-800">
                  {total} tài khoản đang hoạt động · {describeAudience(audience, provinceNames)}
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
