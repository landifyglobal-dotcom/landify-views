'use client';

import { useEffect } from 'react';

type FullScreenLoadingProps = {
  open: boolean;
  message: string;
};

export function FullScreenLoading({ open, message }: FullScreenLoadingProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-4 bg-slate-900/55 px-6 backdrop-blur-[2px]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div
        className="h-11 w-11 animate-spin rounded-full border-[3px] border-white/25 border-t-white shadow-lg"
        aria-hidden
      />
      <p className="max-w-sm text-center text-sm font-medium text-white drop-shadow-sm">
        {message || 'Đang xử lý...'}
      </p>
    </div>
  );
}
