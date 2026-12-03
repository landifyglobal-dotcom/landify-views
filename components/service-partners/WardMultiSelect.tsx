'use client';

import { CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import { useMemo, useState } from 'react';

function fold(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

/** Chọn nhiều xã / phường hoạt động (danh sách xã phường mới của TP. Cần Thơ) */
export function WardMultiSelect({
  value,
  onChange,
  max,
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  max: number;
}) {
  const [q, setQ] = useState('');
  const selected = useMemo(() => new Set(value), [value]);
  const results = useMemo(() => {
    const term = fold(q.trim());
    return CAN_THO_WARDS_NEW_SORTED.filter((w) => !term || fold(w.fullName).includes(term));
  }, [q]);

  const toggle = (id: number) => {
    if (selected.has(id)) onChange(value.filter((x) => x !== id));
    else if (value.length < max) onChange([...value, id]);
  };
  const addAllResults = () => {
    const next = [...value];
    for (const w of results) {
      const id = Number(w.id);
      if (!selected.has(id) && next.length < max) next.push(id);
    }
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm xã / phường…"
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none"
        />
        <button
          type="button"
          onClick={addAllResults}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Chọn tất cả kết quả
        </button>
        {value.length ? (
          <button type="button" onClick={() => onChange([])} className="text-xs font-semibold text-rose-700 hover:underline">
            Bỏ chọn hết
          </button>
        ) : null}
        <span className="text-xs text-slate-500">
          Đã chọn {value.length}/{max}
        </span>
      </div>
      <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((w) => {
          const id = Number(w.id);
          const on = selected.has(id);
          return (
            <label
              key={w.id}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm ${
                on ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-50'
              }`}
            >
              <input type="checkbox" checked={on} onChange={() => toggle(id)} className="accent-teal-700" />
              {w.fullName}
            </label>
          );
        })}
        {results.length === 0 ? <p className="px-2 py-1 text-xs text-slate-500">Không tìm thấy.</p> : null}
      </div>
    </div>
  );
}
