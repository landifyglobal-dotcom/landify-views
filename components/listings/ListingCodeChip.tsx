'use client';

import { useEffect, useState } from 'react';

const BASE =
  'inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] leading-4 font-semibold tracking-wide text-slate-800';

/**
 * Mã tin (vd "C1A2B3") — khớp mã trong thông báo / email để tìm đúng tin nhanh.
 * `copyable` (mặc định): bấm để chép mã. Đặt `copyable={false}` khi chip nằm trong 1 nút khác.
 */
export function ListingCodeChip({
  code,
  copyable = true,
  className = '',
}: {
  code?: string | null;
  copyable?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);

  const value = code?.trim();
  if (!value) return null;

  if (!copyable) {
    return (
      <span className={`${BASE} ${className}`} title={`Mã tin ${value}`}>
        {value}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard?.writeText(value).then(
          () => setCopied(true),
          () => undefined,
        );
      }}
      title={`Mã tin ${value} — bấm để sao chép`}
      aria-label={`Sao chép mã tin ${value}`}
      className={`${BASE} transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800 ${className}`}
    >
      {value}
      <span aria-live="polite" className="font-sans text-[10px] font-medium text-slate-500">
        {copied ? 'Đã chép' : null}
      </span>
      {copied ? null : (
        <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3 text-slate-400" fill="none" stroke="currentColor">
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" strokeWidth="1.4" />
          <path
            d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5"
            strokeWidth="1.4"
          />
        </svg>
      )}
    </button>
  );
}
