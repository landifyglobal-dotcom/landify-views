'use client';

import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { PlatformPolicyContent } from '@/components/policy/PlatformPolicyContent';
import { POLICY_PATH, POLICY_TITLE } from '@/lib/platform-policy';

/**
 * Link mở modal Chính sách, quy định và cam kết (toàn văn) — không rời trang đang thao tác (vd. form đăng tin).
 * Modal render qua portal để không lồng trong <form> / vùng cuộn của trang.
 */
export function PolicyModalLink({
  children = 'Chính sách, quy định và cam kết',
  className = 'font-semibold text-[#0F766E] underline decoration-teal-300 underline-offset-2 hover:text-[#115E59]',
}: {
  children?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  const dialog = open ? (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Đóng" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.18)] sm:max-h-[88vh] sm:rounded-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold tracking-[0.16em] text-slate-400 uppercase">Chính sách & bảo mật</p>
            <h2 id={titleId} className="mt-0.5 font-display text-base font-extrabold text-[#115E59] sm:text-lg">
              {POLICY_TITLE}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Đóng"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          <PlatformPolicyContent idPrefix="modal-" compact />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
          <Link
            href={POLICY_PATH}
            target="_blank"
            className="text-xs font-semibold text-[#0F766E] underline-offset-2 hover:underline"
          >
            Mở trang chính sách ↗
          </Link>
          <button
            type="button"
            onClick={close}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#115E59] px-5 text-sm font-semibold text-white hover:brightness-110"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {dialog && typeof document !== 'undefined' ? createPortal(dialog, document.body) : null}
    </>
  );
}
