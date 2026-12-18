"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type RowAction = {
  key: string;
  /** nhãn ngắn: chữ trong menu khi thu gọn */
  label: string;
  /** tooltip + nhãn đọc màn hình (mặc định = label) */
  title?: string;
  icon: ReactNode;
  tone?: "teal" | "slate" | "rose";
  onClick?: () => void;
  /** có href thì là liên kết (vd. mở bản đồ) */
  href?: string;
};

const TONE = {
  teal: "text-[#115E59] hover:bg-teal-50",
  slate: "text-slate-600 hover:bg-slate-100",
  rose: "text-rose-600 hover:bg-rose-50",
} as const;

const iconBtn =
  "inline-flex h-7 w-7 items-center justify-center rounded-lg align-middle transition";

/** Icon 16px dùng chung cho các thao tác */
export function ActionIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/**
 * Các thao tác của 1 dòng: mở rộng = hàng icon; thu gọn = một nút "⋯" mở menu (icon + chữ).
 * Menu dùng vị trí cố định theo nút nên không bị bảng cuộn ngang cắt mất.
 */
export function FileRowActions({
  actions,
  collapsed,
}: {
  actions: RowAction[];
  collapsed: boolean;
}) {
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  // chuyển sang chế độ mở rộng thì đóng menu đang mở
  useEffect(() => {
    if (!collapsed) setMenu(null);
  }, [collapsed]);

  if (!collapsed) {
    return (
      <span className="inline-flex items-center gap-1">
        {actions.map((a) =>
          a.href ? (
            <Link
              key={a.key}
              href={a.href}
              className={`${iconBtn} ${TONE[a.tone ?? "teal"]}`}
              title={a.title ?? a.label}
              aria-label={a.title ?? a.label}
            >
              {a.icon}
            </Link>
          ) : (
            <button
              key={a.key}
              type="button"
              onClick={a.onClick}
              className={`${iconBtn} ${TONE[a.tone ?? "teal"]}`}
              title={a.title ?? a.label}
              aria-label={a.title ?? a.label}
            >
              {a.icon}
            </button>
          ),
        )}
      </span>
    );
  }

  const open = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    setMenu({ top: r.bottom + 4, right: window.innerWidth - r.right });
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (menu ? setMenu(null) : open())}
        aria-haspopup="menu"
        aria-expanded={!!menu}
        className={`${iconBtn} text-slate-600 hover:bg-slate-100`}
        title="Thao tác"
        aria-label="Thao tác"
      >
        <ActionIcon>
          <circle cx="5" cy="12" r="1" />
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
        </ActionIcon>
      </button>
      {menu ? (
        <div
          ref={menuRef}
          role="menu"
          style={{ position: "fixed", top: menu.top, right: menu.right }}
          className="z-[60] min-w-[190px] rounded-xl border border-slate-200 bg-white py-1 text-left shadow-lg"
        >
          {actions.map((a) => {
            const cls = `flex w-full items-center gap-2.5 px-3 py-2 text-sm hover:bg-slate-50 ${
              a.tone === "rose" ? "text-rose-600" : "text-slate-700"
            }`;
            const inner = (
              <>
                <span className={TONE[a.tone ?? "teal"].split(" ")[0]}>
                  {a.icon}
                </span>
                {a.label}
              </>
            );
            return a.href ? (
              <Link
                key={a.key}
                href={a.href}
                role="menuitem"
                className={cls}
                onClick={() => setMenu(null)}
              >
                {inner}
              </Link>
            ) : (
              <button
                key={a.key}
                type="button"
                role="menuitem"
                className={cls}
                onClick={() => {
                  setMenu(null);
                  a.onClick?.();
                }}
              >
                {inner}
              </button>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
