'use client';

import { StatsBreakdown } from '@/components/admin/StatsBreakdown';
import { cn } from '@/lib/cn';
import { STATS_OTHER_COLOR } from '@/lib/stats-palette';
import { useState } from 'react';

export type DonutRow = { key: string; label: string; value: number; color: string };

const nf = new Intl.NumberFormat('vi-VN');
const OTHER_COLOR = STATS_OTHER_COLOR;
const MAX_SLICES = 5;
const R = 42;
const C = 2 * Math.PI * R;
const GAP = 2;

/** Giữ tối đa MAX_SLICES phần lớn nhất, còn lại gộp "Khác" (màu xám, không dùng thêm sắc độ) */
function fold(rows: DonutRow[]): DonutRow[] {
  const live = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  // Phần đã mang màu "Khác" (và phần dôi ra ngoài MAX_SLICES) gộp chung một lát xám
  const named = live.filter((r) => r.color !== OTHER_COLOR).slice(0, MAX_SLICES);
  const keep = new Set(named.map((r) => r.key));
  const rest = live.filter((r) => !keep.has(r.key));
  if (rest.length === 0) return named;
  if (rest.length === 1 && rest[0].color !== OTHER_COLOR) return [...named, rest[0]];
  return [...named, { key: '__other', label: 'Khác', value: rest.reduce((s, r) => s + r.value, 0), color: OTHER_COLOR }];
}

/**
 * Biểu đồ tròn (vành khuyên) cho một tổng chia thành ≥ 2 phần; chỉ 1 phần hoặc chưa có dữ liệu thì dùng danh sách thanh
 * (vành 100% không có gì để so sánh). Chú thích liệt kê số lượng và % cho từng phần.
 */
export function StatsDonut({
  title,
  rows,
  unit,
  fallbackColor,
}: {
  title: string;
  rows: DonutRow[];
  unit?: string;
  /** Màu thanh khi quay về dạng danh sách */
  fallbackColor: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const slices = fold(rows);
  const total = slices.reduce((s, r) => s + r.value, 0);

  if (slices.length < 2) {
    return (
      <StatsBreakdown
        title={title}
        color={fallbackColor}
        unit={unit}
        rows={slices.map((r) => ({ label: r.label, value: r.value }))}
      />
    );
  }

  let acc = 0;
  const arcs = slices.map((s) => {
    const frac = s.value / total;
    const start = acc;
    acc += frac * C;
    return { start, len: Math.max(0.5, frac * C - GAP) };
  });
  const active = hover !== null ? slices[hover] : null;

  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <figcaption className="text-sm font-semibold text-slate-900">{title}</figcaption>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 sm:flex-nowrap">
        <div className="relative mx-auto h-32 w-32 shrink-0">
          <svg
            viewBox="0 0 120 120"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={`${title}: ${slices.map((s) => `${s.label} ${s.value}`).join(', ')}`}
            onMouseLeave={() => setHover(null)}
          >
            <circle cx="60" cy="60" r={R} fill="none" stroke="#f1f5f9" strokeWidth="14" />
            {slices.map((s, i) => (
              <circle
                key={s.key}
                cx="60"
                cy="60"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth={hover === i ? 18 : 14}
                strokeDasharray={`${arcs[i].len} ${C - arcs[i].len}`}
                strokeDashoffset={-arcs[i].start}
                opacity={hover === null || hover === i ? 1 : 0.35}
                onMouseEnter={() => setHover(i)}
                className="transition-[stroke-width,opacity]"
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
            <span className="text-lg font-semibold tabular-nums text-slate-900">
              {active ? `${Math.round((active.value / total) * 100)}%` : nf.format(total)}
            </span>
            <span className="max-w-[4.5rem] truncate text-[11px] text-slate-500">{active ? active.label : 'tổng'}</span>
          </div>
        </div>

        <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
          {slices.map((s, i) => (
            <li
              key={s.key}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              className={cn(
                'flex items-center gap-2 rounded px-1 py-0.5',
                hover === i && 'bg-slate-100',
              )}
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate text-slate-700">{s.label}</span>
              <span className="shrink-0 tabular-nums text-slate-900">
                <b className="font-semibold">{nf.format(s.value)}</b>
                {unit ? <span className="ml-1 text-slate-500">{unit}</span> : null}
                <span className="ml-2 inline-block w-9 text-right text-slate-500">
                  {Math.round((s.value / total) * 100)}%
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
