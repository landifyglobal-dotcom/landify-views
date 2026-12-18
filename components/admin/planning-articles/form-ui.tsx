"use client";

import type { ReactNode } from "react";

export const fieldCls =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 disabled:bg-slate-50 disabled:text-slate-400";

export function Field({
  label,
  required,
  children,
  className,
}: {
  label?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className ?? ""}`}>
      {label ? (
        <span className="text-xs font-semibold text-slate-600">
          {required ? <span className="mr-0.5 text-rose-600">*</span> : null}
          {label}
        </span>
      ) : null}
      {children}
    </label>
  );
}

/** Công tắc dạng viên thuốc, chữ nằm trong nút (như thiết kế): tắt = nền xám, bật = nền màu */
export function SwitchPill({
  checked,
  onChange,
  offLabel,
  onLabel,
  disabled,
  tone = "teal",
  title,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  offLabel: string;
  onLabel: string;
  disabled?: boolean;
  tone?: "teal" | "blue";
  title?: string;
}) {
  const on = tone === "blue" ? "bg-blue-500" : "bg-[#115E59]";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={checked ? onLabel : offLabel}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 min-w-[7.5rem] shrink-0 items-center rounded-full px-2 text-xs font-semibold text-white transition disabled:opacity-60 ${
        checked
          ? `${on} justify-start pl-3 pr-9`
          : "justify-end bg-slate-300 pl-9 pr-3"
      }`}
    >
      <span className="whitespace-nowrap">{checked ? onLabel : offLabel}</span>
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "right-0.5" : "left-0.5"}`}
        aria-hidden="true"
      />
    </button>
  );
}
