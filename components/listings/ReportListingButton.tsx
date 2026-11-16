'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, useTransition } from 'react';

import { reportListingAction } from '@/app/actions/listing-reports.actions';

export const LISTING_REPORT_REASONS = [
  'Thông tin sai / không đúng thực tế',
  'Nghi ngờ lừa đảo',
  'Đã cho thuê / hết phòng',
  'Spam / tin trùng lặp',
  'Hình ảnh không phù hợp',
  'SĐT / liên hệ không liên lạc được',
  'Lý do khác',
] as const;

export const LISTING_REPORT_FRAUD_REASON = 'Nghi ngờ lừa đảo';

function isFraudReportReason(reason: string) {
  return reason.trim().toLowerCase() === LISTING_REPORT_FRAUD_REASON.toLowerCase();
}

function FlagIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path
        d="M5 21V4.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M5 4.5h10.5l-1.6 3.4 1.6 3.4H5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type ReportListingButtonProps = {
  listingId: string;
  isLoggedIn?: boolean;
  className?: string;
  /** text | button | icon (cạnh share / lưu) | text-emphasis (link nổi bật trong đoạn văn) */
  variant?: 'button' | 'text' | 'icon' | 'text-emphasis';
  /** Kích thước icon khớp hàng action */
  iconSize?: 'sm' | 'md';
  /** Nhãn hiển thị (variant text / icon title) */
  label?: string;
  onClickCapture?: (e: React.MouseEvent) => void;
};

export function ReportListingButton({
  listingId,
  isLoggedIn = false,
  className = '',
  variant = 'text',
  iconSize = 'md',
  label,
  onClickCapture,
}: ReportListingButtonProps) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(LISTING_REPORT_REASONS[0]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const submittingRef = useRef(false);

  const close = useCallback(() => {
    if (submittingRef.current) return;
    setOpen(false);
    setError(null);
    setDone(false);
    setDescription('');
    setReason(LISTING_REPORT_REASONS[0]);
    submittingRef.current = false;
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  const iconBox =
    iconSize === 'sm'
      ? 'inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-rose-600'
      : 'inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-rose-600';
  const iconSvg = iconSize === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  const triggerClass =
    variant === 'icon'
      ? `${iconBox} ${className}`
      : variant === 'button'
        ? `inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 ${className}`
        : variant === 'text-emphasis'
          ? `inline text-[11px] font-bold text-rose-600 underline decoration-rose-400/70 underline-offset-2 transition hover:text-rose-700 hover:decoration-rose-500 sm:text-xs ${className}`
          : `text-[11px] font-semibold text-slate-400 underline-offset-2 transition hover:text-rose-600 hover:underline ${className}`;

  const triggerLabel =
    label?.trim() || (isLoggedIn ? 'Báo cáo tin này' : 'Đăng nhập để báo cáo tin');

  const dialog = open ? (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50"
        aria-label="Đóng"
        onClick={close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_40px_rgba(15,23,42,0.18)] sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {done ? (
          <div className="py-2 text-center">
            <p id={titleId} className="font-display text-lg font-bold text-slate-900">
              Đã gửi báo cáo
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {isFraudReportReason(reason)
                ? 'Cảm ơn bạn. Tin đăng đã được tạm ẩn để kiểm tra. Đội ngũ sẽ xử lý sớm.'
                : 'Cảm ơn bạn. Đội ngũ sẽ kiểm tra tin đăng sớm nhất có thể.'}
            </p>
            <button
              type="button"
              onClick={close}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-[#115E59] px-4 text-sm font-semibold text-white hover:brightness-110"
            >
              Đóng
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (submittingRef.current || pending) return;
              submittingRef.current = true;
              setError(null);
              startTransition(async () => {
                try {
                  const result = await reportListingAction({
                    listingId,
                    reason,
                    description,
                  });
                  if (!result.ok) {
                    setError(result.error || 'Không gửi được báo cáo.');
                    submittingRef.current = false;
                    return;
                  }
                  setDone(true);
                } catch {
                  setError('Không gửi được báo cáo.');
                  submittingRef.current = false;
                }
              });
            }}
            className="space-y-3"
          >
            <div>
              <h2 id={titleId} className="font-display text-lg font-bold text-slate-900">
                Báo cáo tin đăng
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Chọn lý do để chúng tôi xử lý nhanh hơn.
              </p>
            </div>

            <label className="block">
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Lý do
              </span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-[#115E59]"
                required
              >
                {LISTING_REPORT_REASONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {isFraudReportReason(reason) ? (
                <p className="mt-1.5 text-xs font-medium text-amber-700">
                  Lý do này sẽ tạm ẩn tin đăng ngay để admin kiểm tra.
                </p>
              ) : null}
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Mô tả thêm (tuỳ chọn)
              </span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Chi tiết giúp kiểm duyệt dễ hơn…"
                className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#115E59]"
              />
            </label>

            {error ? (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={close}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                disabled={pending}
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {pending ? 'Đang gửi…' : 'Gửi báo cáo'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  ) : null;

  if (!isLoggedIn) {
    return (
      <Link
        href="/login"
        className={triggerClass}
        title={triggerLabel}
        aria-label={triggerLabel}
        onClick={onClickCapture}
      >
        {variant === 'icon' ? <FlagIcon className={iconSvg} /> : triggerLabel}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          onClickCapture?.(e);
          setOpen(true);
        }}
        className={triggerClass}
        title={triggerLabel}
        aria-label={triggerLabel}
      >
        {variant === 'icon' ? <FlagIcon className={iconSvg} /> : 'Báo cáo tin này'}
      </button>
      {dialog}
    </>
  );
}
