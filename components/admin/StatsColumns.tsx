'use client';

import { useState } from 'react';

export type ColumnRow = { label: string; value: number; hint?: string; color?: string };

const nf = new Intl.NumberFormat('vi-VN');

/**
 * Biểu đồ cột theo nhóm (ít cột, mỗi cột ghi số ngay trên đầu). Một đại lượng nên cùng một màu,
 * trừ khi từng cột có `color` riêng (ví dụ "kỳ trước" xám, "kỳ này" màu chính).
 */
export function StatsColumns({
  title,
  subtitle,
  rows,
  color,
  unit,
  height = 140,
}: {
  title: string;
  subtitle?: string;
  rows: ColumnRow[];
  color: string;
  unit?: string;
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const empty = rows.every((r) => r.value === 0);
  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <figcaption>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
      </figcaption>
      {empty ? (
        <p className="mt-3 flex items-center justify-center rounded-lg bg-slate-50 px-3 text-center text-sm text-slate-500" style={{ height }}>
          Chưa có dữ liệu.
        </p>
      ) : (
        <div
          role="img"
          aria-label={`${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`}
          className="mt-4 flex items-end gap-2 border-b border-slate-300"
          style={{ height }}
          onMouseLeave={() => setHover(null)}
        >
          {rows.map((r, i) => (
            <div
              key={r.label}
              onMouseEnter={() => setHover(i)}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t ${hover === i ? 'bg-slate-100/80' : ''}`}
            >
              <span className="mb-1 text-xs font-semibold tabular-nums text-slate-900">{nf.format(r.value)}</span>
              <div
                className="w-full max-w-[32px] rounded-t-[4px]"
                style={{
                  height: `${(r.value / max) * (height - 28)}px`,
                  minHeight: r.value > 0 ? 2 : 0,
                  background: r.color ?? color,
                }}
              />
            </div>
          ))}
        </div>
      )}
      <div className="mt-1.5 flex gap-2">
        {rows.map((r) => (
          <div key={r.label} className="min-w-0 flex-1 text-center text-[11px] leading-tight text-slate-600">
            <p className="break-words">{r.label}</p>
            {r.hint ? <p className="mt-0.5 text-slate-500">{r.hint}</p> : null}
          </div>
        ))}
      </div>
      {unit ? <p className="mt-2 text-right text-[11px] text-slate-500">Đơn vị: {unit}</p> : null}
    </figure>
  );
}
