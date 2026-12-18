"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Modal dùng chung cho trang dữ liệu quy hoạch / địa chính.
 * Đóng bằng Esc, bấm nền hoặc nút ✕ — trừ khi `locked` (đang tải lên: không cho đóng giữa chừng).
 */
export function PlanningModal({
  title,
  subtitle,
  onClose,
  locked = false,
  size = "md",
  children,
}: {
  title: string;
  /** dòng phụ nằm cùng hàng với tiêu đề (vd. tên file · số lượng) */
  subtitle?: ReactNode;
  onClose: () => void;
  locked?: boolean;
  size?: "md" | "lg" | "xl";
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !lockedRef.current) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl outline-none ${
          size === "xl"
            ? "max-w-[1400px]"
            : size === "lg"
              ? "max-w-3xl"
              : "max-w-2xl"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            {subtitle ? (
              <p className="min-w-0 text-sm text-slate-600">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={locked}
            className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
