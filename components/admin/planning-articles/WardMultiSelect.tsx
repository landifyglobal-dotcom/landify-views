"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SimpleOption } from "@/components/dashboard/import-wizard/api";
import { fieldCls } from "@/components/admin/planning-articles/form-ui";

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/** Chọn nhiều xã/phường: nút mở danh sách có ô tìm, tick từng mục, "Chọn tất cả" / "Bỏ chọn". */
export function WardMultiSelect({
  label,
  rows,
  value,
  onChange,
  disabled,
  loading,
  className,
}: {
  label: string;
  rows: SimpleOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);

  // đóng khi bấm ra ngoài
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const selected = useMemo(() => new Set(value), [value]);
  const visible = useMemo(() => {
    const k = fold(q.trim());
    return k ? rows.filter((r) => fold(r.name).includes(k)) : rows;
  }, [rows, q]);

  const toggle = (id: string) =>
    onChange(selected.has(id) ? value.filter((x) => x !== id) : [...value, id]);
  const setMany = (ids: string[], on: boolean) => {
    const next = new Set(value);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange(Array.from(next));
  };

  const names = value.map((id) => rows.find((r) => r.id === id)?.name ?? id);
  const summary = loading
    ? "Đang tải…"
    : value.length === 0
      ? `Tất cả ${label.toLowerCase()}`
      : value.length <= 2
        ? names.join(", ")
        : `${names.slice(0, 2).join(", ")} +${value.length - 2}`;
  const link =
    "rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50 disabled:text-slate-400";

  return (
    <div ref={box} className={`relative space-y-1.5 ${className ?? ""}`}>
      <span className="text-xs font-semibold text-slate-600">
        {label}
        {value.length ? (
          <span className="ml-1 font-normal text-slate-400">
            · đã chọn {value.length}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || loading}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={names.join(", ")}
        className={`${fieldCls} flex items-center justify-between gap-2 text-left ${value.length ? "" : "text-slate-500"}`}
      >
        <span className="truncate">{summary}</span>
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-slate-500"
          fill="none"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-20 mt-1 rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm xã/phường"
              autoFocus
              className="h-9 w-full rounded-md border border-slate-200 px-2.5 text-sm outline-none focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15"
            />
            <div className="mt-1.5 flex items-center gap-1">
              <button
                type="button"
                className={link}
                onClick={() =>
                  setMany(
                    visible.map((r) => r.id),
                    true,
                  )
                }
                disabled={visible.length === 0}
              >
                Chọn tất cả{q.trim() ? " đang lọc" : ""}
              </button>
              <button
                type="button"
                className={link}
                onClick={() =>
                  setMany(q.trim() ? visible.map((r) => r.id) : value, false)
                }
                disabled={value.length === 0}
              >
                Bỏ chọn{q.trim() ? " đang lọc" : ""}
              </button>
              <span className="ml-auto text-xs text-slate-400">
                {visible.length.toLocaleString("vi-VN")} /{" "}
                {rows.length.toLocaleString("vi-VN")}
              </span>
            </div>
          </div>
          <ul
            role="listbox"
            aria-multiselectable="true"
            className="max-h-56 overflow-y-auto py-1"
          >
            {visible.length === 0 ? (
              <li className="px-3 py-3 text-center text-sm text-slate-400">
                Không có xã/phường phù hợp.
              </li>
            ) : (
              visible.map((r) => (
                <li key={r.id} role="option" aria-selected={selected.has(r.id)}>
                  <label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#115E59]"
                    />
                    <span className="truncate">{r.name}</span>
                  </label>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
