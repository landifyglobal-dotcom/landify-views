'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';

const PRESETS = [7, 14, 30, 90, 180, 365];
const CUSTOM = 'custom';
const MAX_DAYS = 366;
const MS_DAY = 86_400_000;

/** Hôm nay theo giờ Việt Nam (YYYY-MM-DD) — cùng cách tính với backend */
function todayVn() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

function quickRanges(
  today: string,
): Array<{ label: string; from: string; to: string }> {
  const t = ms(today);
  const y = new Date(t).getUTCFullYear();
  const m = new Date(t).getUTCMonth();
  const monthStart = Date.UTC(y, m, 1);
  const prevStart = Date.UTC(y, m - 1, 1);
  return [
    { label: 'Hôm nay', from: today, to: today },
    { label: 'Hôm qua', from: iso(t - MS_DAY), to: iso(t - MS_DAY) },
    { label: 'Tháng này', from: iso(monthStart), to: today },
    {
      label: 'Tháng trước',
      from: iso(prevStart),
      to: iso(monthStart - MS_DAY),
    },
    { label: 'Năm nay', from: iso(Date.UTC(y, 0, 1)), to: today },
  ];
}

/**
 * Bộ lọc thời gian: "N ngày gần nhất" hoặc "từ ngày – đến ngày" (tối đa 366 ngày, không vượt quá hôm nay).
 * Đẩy vào URL (?days= hoặc ?from=&to=) để trang tải lại dữ liệu ở server.
 */
export function StatsRangeFilter({
  days,
  from,
  to,
  basePath = '/admin/stats',
}: {
  days: number;
  /** Có cả from và to = đang xem khoảng tùy chọn */
  from?: string;
  to?: string;
  basePath?: string;
}) {
  const router = useRouter();
  const today = useMemo(todayVn, []);
  const isCustom = Boolean(from && to);
  const [mode, setMode] = useState<string>(isCustom ? CUSTOM : String(days));
  const [dFrom, setDFrom] = useState(from ?? '');
  const [dTo, setDTo] = useState(to ?? '');
  const [error, setError] = useState<string | null>(null);

  const go = (qs: string) => router.push(`${basePath}?${qs}`);

  const apply = (e: FormEvent) => {
    e.preventDefault();
    if (mode !== CUSTOM) {
      setError(null);
      go(`days=${mode}`);
      return;
    }
    if (!dFrom || !dTo) return setError('Chọn đủ "Từ ngày" và "Đến ngày".');
    if (dFrom > dTo)
      return setError('"Từ ngày" phải trước hoặc bằng "Đến ngày".');
    if (dFrom > today) return setError('"Từ ngày" không được ở tương lai.');
    const to2 = dTo > today ? today : dTo;
    if ((ms(to2) - ms(dFrom)) / MS_DAY + 1 > MAX_DAYS)
      return setError(`Khoảng thời gian tối đa ${MAX_DAYS} ngày.`);
    setError(null);
    go(`from=${dFrom}&to=${to2}`);
  };

  const quick = (r: { from: string; to: string }) => {
    setMode(CUSTOM);
    setDFrom(r.from);
    setDTo(r.to);
    setError(null);
    go(`from=${r.from}&to=${r.to}`);
  };

  const field =
    'h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm outline-none focus:border-teal-600';

  return (
    <form
      onSubmit={apply}
      noValidate
      className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2"
    >
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-slate-600">
          Khoảng thời gian
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setError(null);
            }}
            className={`${field} ml-2`}
          >
            {PRESETS.map((d) => (
              <option key={d} value={d}>
                {d} ngày gần nhất
              </option>
            ))}
            <option value={CUSTOM}>Từ ngày – đến ngày…</option>
          </select>
        </label>

        {mode === CUSTOM ? (
          <>
            <label className="text-xs font-medium text-slate-600">
              Từ ngày
              <input
                type="date"
                value={dFrom}
                max={dTo && dTo < today ? dTo : today}
                onChange={(e) => setDFrom(e.target.value)}
                className={`${field} ml-2`}
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Đến ngày
              <input
                type="date"
                value={dTo}
                min={dFrom || undefined}
                max={today}
                onChange={(e) => setDTo(e.target.value)}
                className={`${field} ml-2`}
              />
            </label>
          </>
        ) : null}

        <button
          type="submit"
          className="h-9 shrink-0 whitespace-nowrap rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
        >
          Áp dụng
        </button>
      </div>

      <div className="flex min-h-9 flex-wrap items-center gap-1.5 sm:ml-auto sm:justify-end">
        <span className="text-xs text-slate-500">Chọn nhanh:</span>
        {quickRanges(today).map((r) => {
          const active = isCustom && from === r.from && to === r.to;
          return (
            <button
              key={r.label}
              type="button"
              onClick={() => quick(r)}
              aria-pressed={active}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                active
                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <p role="alert" className="w-full text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : null}
    </form>
  );
}
