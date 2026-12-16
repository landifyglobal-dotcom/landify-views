'use client';

import { cn } from '@/lib/cn';
import { useMemo, useState } from 'react';

export type StatsSeries = { key: string; label: string; color: string };
export type StatsBarPoint = { date: string; values: number[] };

/** "2026-12-08" → "08/12" (kèm năm: "08/12/2026"; năm rút gọn: "08/12/26") */
function fmtDay(date: string, year: 'none' | 'short' | 'full' = 'none') {
  const [y, m, d] = date.split('-');
  if (year === 'full') return `${d}/${m}/${y}`;
  if (year === 'short') return `${d}/${m}/${y.slice(2)}`;
  return `${d}/${m}`;
}

/** Trần trục Y "tròn" để vạch lưới dễ đọc (1, 2, 5, 10, 20, 50…) */
function niceMax(max: number) {
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 4, 6, 8, 10]) {
    if (m * pow >= max) return m * pow;
  }
  return 10 * pow;
}

const nf = new Intl.NumberFormat('vi-VN');

/**
 * Biểu đồ cột theo ngày: 1 chuỗi (cột đơn) hoặc nhiều chuỗi (cột chồng).
 * Cột mảnh (≤ 24px), đầu cột bo 4px, khe 2px giữa các đoạn; hover hiện chi tiết; có bảng số liệu thay thế.
 */
export function StatsBarChart({
  title,
  subtitle,
  series,
  points,
  emptyHint,
}: {
  title: string;
  subtitle?: string;
  series: StatsSeries[];
  points: StatsBarPoint[];
  emptyHint?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  const n = points.length;
  const totals = useMemo(() => points.map((p) => p.values.reduce((s, v) => s + v, 0)), [points]);
  const sum = totals.reduce((s, v) => s + v, 0);
  const top = niceMax(Math.max(0, ...totals));
  const ticks = useMemo(() => {
    if (n === 0) return [] as number[];
    const count = Math.min(6, n);
    if (count === 1) return [0];
    return Array.from(new Set(Array.from({ length: count }, (_, i) => Math.round((i * (n - 1)) / (count - 1)))));
  }, [n]);
  const stacked = series.length > 1;
  const gapPx = n <= 90 ? 1 : 0;

  const hoverPoint = hover !== null ? points[hover] : null;
  const hoverPct = hover !== null && n > 0 ? ((hover + 0.5) / n) * 100 : 0;
  // Tooltip nằm cạnh cột (không che cột đang trỏ vào, không tràn lên tiêu đề / chú thích)
  const tipTransform = hover !== null && hover < n / 2 ? 'translateX(14px)' : 'translateX(calc(-100% - 14px))';

  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <figcaption className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {stacked ? (
            <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
              {series.map((s) => (
                <li key={s.key} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
                  {s.label}
                </li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            aria-pressed={asTable}
            className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {asTable ? 'Xem biểu đồ' : 'Xem bảng số liệu'}
          </button>
        </div>
      </figcaption>

      {asTable ? (
        <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Ngày</th>
                {series.map((s) => (
                  <th key={s.key} className="px-3 py-2 text-right font-semibold">
                    {s.label}
                  </th>
                ))}
                {stacked ? <th className="px-3 py-2 text-right font-semibold">Tổng</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {[...points].reverse().map((p) => (
                <tr key={p.date}>
                  <td className="px-3 py-1.5 tabular-nums">{fmtDay(p.date, 'full')}</td>
                  {p.values.map((v, i) => (
                    <td key={series[i]?.key ?? i} className="px-3 py-1.5 text-right tabular-nums">
                      {nf.format(v)}
                    </td>
                  ))}
                  {stacked ? (
                    <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                      {nf.format(p.values.reduce((s, v) => s + v, 0))}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : sum === 0 ? (
        <p className="mt-3 flex h-40 items-center justify-center rounded-lg bg-slate-50 px-4 text-center text-sm text-slate-500">
          {emptyHint ?? 'Chưa có dữ liệu trong khoảng thời gian này.'}
        </p>
      ) : (
        <div
          role="img"
          aria-label={`${title}: tổng ${nf.format(sum)} trong ${n} ngày`}
          className="mt-4 flex gap-2"
        >
          {/* Trục Y */}
          <div className="relative h-40 w-9 shrink-0 text-right text-[11px] tabular-nums text-slate-500">
            {[1, 0.5, 0].map((f) => (
              <span
                key={f}
                className="absolute right-0 -translate-y-1/2"
                style={{ top: `${(1 - f) * 100}%` }}
              >
                {nf.format(Math.round(top * f))}
              </span>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <div className="relative h-40" onMouseLeave={() => setHover(null)}>
              {[0, 0.5, 1].map((f) => (
                <div
                  key={f}
                  aria-hidden
                  className={cn('absolute inset-x-0 border-t', f === 0 ? 'border-slate-300' : 'border-slate-100')}
                  style={{ top: `${(1 - f) * 100}%` }}
                />
              ))}

              <div className="absolute inset-0 flex">
                {points.map((p, i) => {
                  const total = totals[i];
                  const topIdx = (() => {
                    for (let k = p.values.length - 1; k >= 0; k -= 1) if (p.values[k] > 0) return k;
                    return -1;
                  })();
                  return (
                    <div
                      key={p.date}
                      onMouseEnter={() => setHover(i)}
                      onTouchStart={() => setHover(i)}
                      className={cn(
                        'relative flex h-full min-w-0 flex-1 items-end justify-center',
                        hover === i && 'bg-slate-100/80',
                      )}
                      style={{ paddingInline: gapPx }}
                    >
                      {total > 0 ? (
                        <div
                          className="flex w-full max-w-[24px] flex-col-reverse gap-[2px]"
                          style={{ height: `${(total / top) * 100}%` }}
                        >
                          {p.values.map((v, k) =>
                            v > 0 ? (
                              <div
                                key={series[k]?.key ?? k}
                                className={cn(k === topIdx && 'rounded-t-[4px]')}
                                style={{
                                  flex: `${v} 1 0%`,
                                  minHeight: 2,
                                  background: series[k]?.color,
                                }}
                              />
                            ) : null,
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {hoverPoint ? (
                <div
                  className="pointer-events-none absolute z-10 w-max min-w-[9rem] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
                  style={{ left: `${hoverPct}%`, top: 4, transform: tipTransform }}
                >
                  <p className="font-semibold text-slate-900">{fmtDay(hoverPoint.date, 'full')}</p>
                  <ul className="mt-1 space-y-0.5">
                    {series.map((s, k) => (
                      <li key={s.key} className="flex items-center justify-between gap-4 text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <span aria-hidden className="h-2 w-2 rounded-[2px]" style={{ background: s.color }} />
                          {s.label}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {nf.format(hoverPoint.values[k] ?? 0)}
                        </span>
                      </li>
                    ))}
                    {stacked ? (
                      <li className="flex items-center justify-between gap-4 border-t border-slate-100 pt-0.5 text-slate-700">
                        <span>Tổng</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {nf.format(totals[hover as number])}
                        </span>
                      </li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* Trục X */}
            <div className="relative mt-1.5 h-4 text-[11px] tabular-nums text-slate-500">
              {ticks.map((idx, t) => (
                <span
                  key={idx}
                  className="absolute top-0 whitespace-nowrap"
                  style={{
                    left: `${((idx + 0.5) / n) * 100}%`,
                    transform: `translateX(${t === 0 ? '-20%' : t === ticks.length - 1 ? '-80%' : '-50%'})`,
                  }}
                >
                  {fmtDay(points[idx].date, n > 120 ? 'short' : 'none')}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
