'use client';

import { formatDate } from '@/lib/billing';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const DAY_MS = 24 * 60 * 60 * 1000;

type Preset = { id: string; label: string; range: () => { from: Date; to: Date | null } };

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const PRESETS: Preset[] = [
  { id: 'today', label: 'Hôm nay', range: () => ({ from: startOfDay(new Date()), to: null }) },
  { id: '7d', label: '7 ngày', range: () => ({ from: new Date(Date.now() - 7 * DAY_MS), to: null }) },
  { id: '30d', label: '30 ngày', range: () => ({ from: new Date(Date.now() - 30 * DAY_MS), to: null }) },
  {
    id: 'month',
    label: 'Tháng này',
    range: () => {
      const n = new Date();
      return { from: new Date(n.getFullYear(), n.getMonth(), 1), to: null };
    },
  },
  {
    id: 'prev-month',
    label: 'Tháng trước',
    range: () => {
      const n = new Date();
      return { from: new Date(n.getFullYear(), n.getMonth() - 1, 1), to: new Date(n.getFullYear(), n.getMonth(), 1) };
    },
  },
  { id: '90d', label: '90 ngày', range: () => ({ from: new Date(Date.now() - 90 * DAY_MS), to: null }) },
  { id: 'year', label: 'Năm nay', range: () => ({ from: new Date(new Date().getFullYear(), 0, 1), to: null }) },
];

/** ISO → yyyy-mm-dd (giờ máy) cho ô date */
function toDateInput(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** yyyy-mm-dd → ISO đầu ngày (giờ máy); `nextDay` = đầu ngày hôm sau (mốc "đến" không gồm) */
function fromDateInput(value: string, nextDay = false) {
  if (!value) return '';
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d + (nextDay ? 1 : 0)).toISOString();
}

/** Mốc "đến" lưu dạng đầu ngày hôm sau → hiển thị lùi 1 ms cho đúng ngày cuối được chọn */
const toEndInput = (iso: string) => (iso ? toDateInput(new Date(Date.parse(iso) - 1).toISOString()) : '');

/**
 * Bộ lọc khoảng thời gian cho các trang thống kê admin: chọn nhanh + từ ngày / đến ngày.
 * Ghi `?from=&to=` (ISO, `to` không gồm mốc) vào URL của `basePath`.
 */
export function StatsRangeFilter({
  basePath,
  from,
  to,
  appliedFrom,
  appliedTo,
  onError,
  extraParams,
}: {
  basePath: string;
  /** Tham số khác cần giữ trên URL khi đổi khoảng thời gian (vd. tab trạng thái, từ khoá) */
  extraParams?: Record<string, string>;
  /** Giá trị đang có trên URL ('' = mặc định của trang) */
  from: string;
  to: string;
  /** Khoảng thực tế API đã áp dụng — hiện dòng "Khoảng đang xem" */
  appliedFrom?: string;
  appliedTo?: string;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [fromInput, setFromInput] = useState(() => toDateInput(from));
  const [toInput, setToInput] = useState(() => toEndInput(to));

  const go = (f: string, t: string) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(extraParams ?? {})) if (v) qs.set(k, v);
    if (f) qs.set('from', f);
    if (t) qs.set('to', t);
    router.push(`${basePath}${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  const applyPreset = (p: Preset) => {
    const r = p.range();
    setFromInput(toDateInput(r.from.toISOString()));
    setToInput(r.to ? toEndInput(r.to.toISOString()) : '');
    onError(null);
    go(r.from.toISOString(), r.to ? r.to.toISOString() : '');
  };

  return (
    <section className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p)}
            className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
          >
            {p.label}
          </button>
        ))}
      </div>
      <form
        className="ml-auto flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = fromDateInput(fromInput);
          const t = fromDateInput(toInput, true);
          if (f && t && f >= t) {
            onError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
            return;
          }
          onError(null);
          go(f, t);
        }}
      >
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-600">Từ ngày</span>
          <input
            type="date"
            value={fromInput}
            max={toInput || undefined}
            onChange={(e) => setFromInput(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-600">Đến ngày</span>
          <input
            type="date"
            value={toInput}
            min={fromInput || undefined}
            onChange={(e) => setToInput(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm"
          />
        </label>
        <button type="submit" className="h-9 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800">
          Xem
        </button>
        {from || to ? (
          <button
            type="button"
            onClick={() => {
              setFromInput('');
              setToInput('');
              onError(null);
              go('', '');
            }}
            className="h-9 px-2 text-xs font-semibold text-slate-500 hover:text-rose-700 hover:underline"
          >
            Về mặc định
          </button>
        ) : null}
      </form>
      {appliedFrom && appliedTo ? (
        <p className="w-full text-xs text-slate-500">
          Khoảng đang xem: {formatDate(appliedFrom, true)} → {formatDate(appliedTo, true)}
        </p>
      ) : null}
    </section>
  );
}
