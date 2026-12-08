'use client';

import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Xem ảnh lớn toàn màn hình: nút trước/sau, phím ←/→/Esc, vuốt ngang trên mobile.
 * Render qua portal để không bị kẹt trong panel/drawer có transform.
 */
export function ImageLightbox({
  images,
  index,
  title,
  onIndexChange,
  onClose,
}: {
  images: string[];
  /** Vị trí ảnh đang xem; null = đóng */
  index: number | null;
  title: string;
  onIndexChange: (next: number) => void;
  onClose: () => void;
}) {
  const count = images.length;
  const open = index != null && count > 0;
  const current = open ? Math.min(index, count - 1) : 0;
  const touchStartX = useRef<number | null>(null);

  const step = useCallback(
    (delta: number) => {
      if (count < 2) return;
      onIndexChange((current + delta + count) % count);
    },
    [count, current, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose, step]);

  if (!open || typeof document === 'undefined') return null;

  const navBtn =
    'absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white backdrop-blur hover:bg-white/25';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh lớn"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-3 sm:p-6"
      onClick={onClose}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current;
        touchStartX.current = null;
        const end = e.changedTouches[0]?.clientX;
        if (start == null || end == null) return;
        const dx = end - start;
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      }}
    >
      <button
        type="button"
        className="absolute top-3 right-3 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/25 sm:top-5 sm:right-5"
        onClick={onClose}
      >
        Đóng
      </button>
      {count > 1 ? (
        <button
          type="button"
          aria-label="Ảnh trước"
          className={`${navBtn} left-2 sm:left-6`}
          onClick={(e) => {
            e.stopPropagation();
            step(-1);
          }}
        >
          ‹
        </button>
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[current]}
        alt={`${title} — ảnh ${current + 1}`}
        className="max-h-[85vh] max-w-[min(96vw,1100px)] rounded-lg object-contain"
        onClick={(e) => e.stopPropagation()}
        draggable={false}
      />
      {count > 1 ? (
        <button
          type="button"
          aria-label="Ảnh sau"
          className={`${navBtn} right-2 sm:right-6`}
          onClick={(e) => {
            e.stopPropagation();
            step(1);
          }}
        >
          ›
        </button>
      ) : null}
      <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">
        {current + 1}/{count}
      </span>
    </div>,
    document.body,
  );
}
