'use client';

import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';

type NoticeTone = 'success' | 'error' | 'info';

const toneStyles: Record<NoticeTone, { banner: string; icon: string; toast: string }> = {
  success: {
    banner: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: 'text-emerald-500',
    toast: 'border-emerald-400/30 bg-[#0f1d2f] text-slate-100',
  },
  error: {
    banner: 'border-red-200 bg-red-50 text-red-800',
    icon: 'text-red-500',
    toast: 'border-red-400/30 bg-[#2a1320] text-red-100',
  },
  info: {
    banner: 'border-teal-200 bg-teal-50 text-teal-900',
    icon: 'text-teal-600',
    toast: 'border-teal-500/30 bg-[#13243a] text-slate-100',
  },
};

export function NotificationBanner({
  message,
  tone = 'info',
  className,
}: {
  message?: string | null;
  tone?: NoticeTone;
  className?: string;
}) {
  const text = String(message ?? '').trim();
  if (!text) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn('rounded-lg border px-3 py-2 text-sm', toneStyles[tone].banner, className)}
    >
      {text}
    </div>
  );
}

export function ToastNotification({
  message,
  title,
  tone = 'success',
  durationMs = 3200,
  showKey,
}: {
  message?: string | null;
  title?: string;
  tone?: NoticeTone;
  durationMs?: number;
  /** Đổi giá trị để hiện lại toast dù nội dung trùng lần trước (vd. bấm Gửi lặp lại cùng một lỗi) */
  showKey?: number | string;
}) {
  const text = String(message ?? '').trim();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!text) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), durationMs);
    return () => clearTimeout(timer);
  }, [text, durationMs, showKey]);

  if (!text || !visible) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[80]">
      <div
        role={tone === 'error' ? 'alert' : 'status'}
        aria-live={tone === 'error' ? 'assertive' : 'polite'}
        className={cn(
          'pointer-events-auto flex min-w-[320px] max-w-[460px] items-start gap-3 rounded-2xl border px-4 py-3 shadow-xl backdrop-blur',
          toneStyles[tone].toast,
        )}
      >
        <span className={cn('mt-0.5 text-lg leading-none', toneStyles[tone].icon)}>●</span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">{title || (tone === 'error' ? 'Có lỗi xảy ra' : 'Thành công')}</p>
          <p className="mt-0.5 text-sm text-slate-300">{text}</p>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="rounded p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          aria-label="Đóng thông báo"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
