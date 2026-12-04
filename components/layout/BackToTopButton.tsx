'use client';

import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';

const RING = 2 * Math.PI * 21; // chu vi vòng tiến độ (r = 21 trong viewBox 48)

/**
 * Nút "Lên đầu trang": chỉ hiện khi đã cuộn quá ~1 màn hình; vòng viền thể hiện phần trang đã đọc.
 * Cuộn mượt (tôn trọng "giảm chuyển động" của hệ điều hành) rồi đưa focus về đầu trang cho bàn phím.
 */
export function BackToTopButton({ labelClassName }: { labelClassName?: string }) {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setVisible(y > Math.max(400, window.innerHeight * 0.8));
      setProgress(max > 0 ? Math.min(1, y / max) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    // Bàn phím / trình đọc màn hình: bắt đầu lại từ đầu trang
    const target = document.querySelector<HTMLElement>('header a, main, body');
    target?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={cn(
        'group flex items-center justify-end gap-2 transition-all duration-200 focus-visible:outline-none',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
      )}
    >
      <span className={labelClassName}>Lên đầu trang</span>
      <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow-lg ring-1 ring-slate-200 transition-transform group-hover:scale-105 group-hover:text-[#0F766E] group-focus-visible:ring-4 group-focus-visible:ring-teal-200">
        <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
          <circle
            cx="24"
            cy="24"
            r="21"
            fill="none"
            stroke="#0F766E"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-150"
          />
        </svg>
        <svg
          viewBox="0 0 20 20"
          className="relative h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          aria-hidden
        >
          <path d="M10 15.5v-11M5 9l5-5 5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}
