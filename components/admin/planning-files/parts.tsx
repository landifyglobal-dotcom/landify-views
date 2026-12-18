"use client";

import { useLocationNames } from "./useLocationNames";
import {
  MAP_FILE_STATUS_OPTIONS,
  type PlanningMapFile,
  type PlanningMapFileStatus,
  locationSummary,
} from "@/lib/planning-files";

export const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5";
export const input =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 disabled:bg-slate-50 disabled:text-slate-400";
export const primaryBtn =
  "inline-flex h-10 items-center justify-center rounded-lg bg-[#115E59] px-5 text-sm font-semibold text-white transition hover:bg-[#0f4f4b] disabled:cursor-not-allowed disabled:opacity-50";
export const ghostBtn =
  "inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

const BADGE_TONE: Record<PlanningMapFile["fileType"], string> = {
  mbtiles: "bg-indigo-100 text-indigo-800",
  kmz: "bg-amber-100 text-amber-800",
  geojson: "bg-emerald-100 text-emerald-800",
  dgn: "bg-sky-100 text-sky-800",
};

export function TypeBadge({ type }: { type: PlanningMapFile["fileType"] }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
        BADGE_TONE[type] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {type.toUpperCase()}
    </span>
  );
}

const STATUS_TONE: Record<PlanningMapFileStatus, string> = {
  active: "bg-emerald-100 text-emerald-800",
  inactive: "bg-slate-200 text-slate-600",
  failed: "bg-rose-100 text-rose-800",
};

export function StatusBadge({ status }: { status: PlanningMapFileStatus }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_TONE[status] ?? STATUS_TONE.inactive}`}
    >
      {MAP_FILE_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status}
    </span>
  );
}

/** Nhãn SSN / TSN + địa chỉ rút gọn */
export function LocationCell({
  file,
  wide,
}: {
  file: PlanningMapFile;
  wide?: boolean;
}) {
  const names = useLocationNames(file);
  const text = locationSummary(file, names);
  if (!text) return <span className="text-xs text-slate-300">—</span>;
  return (
    <div
      className={`flex items-center gap-1.5 ${wide ? "" : "max-w-[380px]"}`}
      title={`${file.ssn ? "Địa chỉ mới" : "Địa chỉ cũ"} · ${text}`}
    >
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${file.ssn ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
      >
        {file.ssn ? "SSN" : "TSN"}
      </span>
      <span className="truncate text-slate-700">{text}</span>
    </div>
  );
}

export function FieldLabel({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  /** trường bắt buộc: hiện dấu * đỏ trước nhãn */
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-slate-600">
        {required ? <span className="mr-0.5 text-rose-600">*</span> : null}
        {label}
        {hint ? (
          <span className="ml-1 font-normal text-slate-400">{hint}</span>
        ) : null}
      </span>
      {children}
    </label>
  );
}
