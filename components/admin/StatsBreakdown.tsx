const nf = new Intl.NumberFormat('vi-VN');

export type BreakdownRow = { label: string; value: number; hint?: string };

/** Danh sách xếp hạng: nhãn + thanh mảnh (6px) + số; một màu vì chỉ là một đại lượng */
export function StatsBreakdown({
  title,
  rows,
  color,
  unit,
  emptyText = 'Chưa có dữ liệu.',
}: {
  title: string;
  rows: BreakdownRow[];
  color: string;
  unit?: string;
  emptyText?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {rows.length === 0 || total === 0 ? (
        <p className="mt-3 text-sm text-slate-500">{emptyText}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-slate-700">{r.label}</span>
                <span className="shrink-0 tabular-nums text-slate-900">
                  <b className="font-semibold">{nf.format(r.value)}</b>
                  {unit ? <span className="ml-1 text-slate-500">{unit}</span> : null}
                  {r.hint ? <span className="ml-2 text-slate-500">{r.hint}</span> : null}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
